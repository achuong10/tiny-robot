mod catalog;
mod download;
mod job;
mod licenses;
mod operations;
mod runtime;
mod store;

use catalog::Model;
use operations::{Kind, Operations};
use runtime::{GenerateResult, Message, Runtime, RuntimeInfo};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Manager, RunEvent, State};
use tokio_util::sync::CancellationToken;

// Narrow native commands. The frontend names catalog IDs and record names,
// never paths, URLs or process arguments. One model process and one active
// generation at a time.

struct Host {
    data: PathBuf,
    // Models live in local (non-roaming) app data: multi-gigabyte files must
    // not follow a roaming profile. Saves stay small and use app data.
    local: PathBuf,
    resources: PathBuf,
    job: job::Job,
    downloads: reqwest::Client,
    loopback: reqwest::Client,
    runtime: tokio::sync::Mutex<Option<Runtime>>,
    operations: Operations,
    shutdown: CancellationToken,
    // Serializes record I/O; holds records that must not be overwritten this run.
    store: Mutex<Vec<String>>,
}

impl Host {
    fn models(&self) -> PathBuf {
        self.local.join("models")
    }
}

fn model(id: &str) -> Result<&'static Model, String> {
    catalog::find(id).ok_or_else(|| format!("Unknown model {id}."))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HostState {
    catalog: &'static [Model],
    installed: Vec<&'static str>,
    runtime: Option<RuntimeInfo>,
    runtime_build: &'static str,
}

#[tauri::command]
async fn host_state(host: State<'_, Host>) -> Result<HostState, String> {
    let models = host.models();
    let installed = catalog::CATALOG.iter().filter(|m| download::installed(&models, m)).map(|m| m.id).collect();
    let runtime = host.runtime.lock().await.as_ref().map(|r| r.info.clone());
    Ok(HostState { catalog: catalog::CATALOG, installed, runtime, runtime_build: catalog::RUNTIME_BUILD })
}

#[tauri::command]
async fn download_model(app: tauri::AppHandle, host: State<'_, Host>, id: String, operation_id: String) -> Result<(), String> {
    let model = model(&id)?;
    let operation = host.operations.begin(Kind::Download, &operation_id)?;
    if download::installed(&host.models(), model) { return Ok(()); }
    download::download(&app, &host.downloads, &host.models(), model, operation.cancel.clone()).await
}

#[tauri::command]
fn cancel_download(host: State<'_, Host>, operation_id: String) {
    host.operations.cancel(Kind::Download, &operation_id);
}

#[tauri::command]
fn cancel_load(host: State<'_, Host>, operation_id: String) { host.operations.cancel(Kind::Load, &operation_id); }

#[tauri::command]
async fn remove_model(host: State<'_, Host>, id: String) -> Result<(), String> {
    let model = model(&id)?;
    let _operation = host.operations.begin(Kind::Remove, &id)?;
    let runtime = host.runtime.lock().await;
    if runtime.as_ref().is_some_and(|r| r.info.model_id == model.id) {
        return Err("Unload this model before removing it.".into());
    }
    download::remove(&host.models(), model)
}

// Vulkan first; the CPU runtime is the fallback when Vulkan fails to load or
// pass the readiness check (Alex, October 24).
#[tauri::command]
async fn load_model(host: State<'_, Host>, id: String, operation_id: String) -> Result<RuntimeInfo, String> {
    let model = model(&id)?;
    let operation = host.operations.begin(Kind::Load, &operation_id)?;
    let models = host.models();
    let mut slot = host.runtime.lock().await;
    if let Some(old) = slot.take() {
        old.stop().await;
    }
    if !download::installed(&models, model) {
        return Err("This model is not installed and verified.".into());
    }
    let path = download::model_path(&models, model);
    let runtimes = host.resources.join("runtime");
    let start = async {
      let vulkan = runtime::start(&host.job, &runtimes.join("vulkan"), &path, model, "vulkan", &host.loopback, operation.cancel.clone()).await;
      Ok::<Runtime, String>(match vulkan {
        Ok(r) => r,
        Err(_) if operation.cancel.is_cancelled() => return Err("Model loading cancelled.".into()),
        Err(reason) => {
            let mut r = runtime::start(&host.job, &runtimes.join("cpu"), &path, model, "cpu", &host.loopback, operation.cancel.clone()).await
                .map_err(|e| format!("{e} (Vulkan also failed: {reason})"))?;
            r.info.fallback_reason = Some(reason);
            r
        }
      })
    };
    // Dropping an in-flight start drops its kill-on-drop child. Shutdown must
    // not wait up to the readiness timeout for this mutex to become available.
    let started = tokio::select! {
        biased;
        _ = host.shutdown.cancelled() => return Err("The app is closing.".into()),
        result = start => result?,
    };
    if operation.cancel.is_cancelled() {
        started.stop().await;
        return Err("Model loading cancelled.".into());
    }
    let info = started.info.clone();
    *slot = Some(started);
    Ok(info)
}

#[tauri::command]
async fn unload_model(host: State<'_, Host>) -> Result<(), String> {
    let _operation = host.operations.begin(Kind::Unload, "unload")?;
    if let Some(r) = host.runtime.lock().await.take() {
        r.stop().await;
    }
    Ok(())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GenerateRequest {
    request_id: String,
    session_id: String,
    messages: Vec<Message>,
    grammar: String,
    max_output_tokens: u32,
}

fn validate(request: &GenerateRequest) -> Result<(), String> {
    let bytes: usize = request.messages.iter().map(|m| m.content.len()).sum();
    if request.messages.is_empty() || request.messages.len() > 8 || bytes > 64 * 1024 {
        return Err("The request is outside the allowed size.".into());
    }
    if request.messages.iter().any(|m| !matches!(m.role.as_str(), "system" | "user" | "assistant")) {
        return Err("The request has an unknown message role.".into());
    }
    if request.grammar.is_empty() || request.grammar.len() > 64 * 1024 || !(1..=768).contains(&request.max_output_tokens) {
        return Err("The request decoding settings are outside the allowed range.".into());
    }
    Ok(())
}

#[tauri::command]
async fn generate(host: State<'_, Host>, request: GenerateRequest) -> Result<GenerateResult, String> {
    validate(&request)?;
    let operation = host.operations.begin(Kind::Generate, &request.request_id)?;
    let (port, key, model) = {
        let runtime = host.runtime.lock().await;
        let r = runtime.as_ref().ok_or("No model is ready.")?;
        if r.info.session_id != request.session_id {
            return Err("The model session changed.".into());
        }
        (r.port, r.key.clone(), model(&r.info.model_id)?)
    };
    let result = runtime::generate(port, &key, &host.loopback, model, &request.messages, &request.grammar, request.max_output_tokens, operation.cancel.clone()).await;
    // A stopped request must actually stop decoding; otherwise restart is the only safe state.
    if result.status != "ok" && !runtime::slot_idle(port, &key, &host.loopback).await {
        if let Some(r) = host.runtime.lock().await.take() {
            r.stop().await;
        }
    }
    Ok(result)
}

#[tauri::command]
fn cancel_generation(host: State<'_, Host>, request_id: String) {
    host.operations.cancel(Kind::Generate, &request_id);
}

#[tauri::command]
async fn open_model_license(id: String) -> Result<(), String> {
    licenses::open(&id).await
}

#[tauri::command]
fn read_store(host: State<'_, Host>, name: String) -> Result<store::StoreRead, String> {
    let mut protected = host.store.lock().unwrap();
    store::read(&host.data.join("save"), &name, &mut protected)
}

#[tauri::command]
fn write_store(host: State<'_, Host>, name: String, json: String) -> Result<(), String> {
    let protected = host.store.lock().unwrap();
    store::write(&host.data.join("save"), &name, &json, &protected)
}

pub fn run() {
    let app = tauri::Builder::default()
        // First: a second launch focuses this window and exits before touching state.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            let local = app.path().app_local_data_dir()?;
            let resources = app.path().resource_dir()?;
            std::fs::create_dir_all(&data)?;
            std::fs::create_dir_all(local.join("models"))?;
            // Partial downloads from an earlier run are ours (catalog file names
            // in our directory, under the single-instance lock); remove them.
            for m in catalog::CATALOG {
                let _ = std::fs::remove_file(local.join("models").join(format!("{}.partial", m.file)));
            }
            app.manage(Host {
                data, local, resources, job: job::Job::new().ok_or("could not create the runtime job object")?,
                downloads: download::client(), loopback: runtime::local_client(),
                runtime: tokio::sync::Mutex::new(None), operations: Operations::default(), shutdown: CancellationToken::new(), store: Mutex::new(Vec::new()),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            host_state, download_model, cancel_download, cancel_load, remove_model, load_model, unload_model,
            generate, cancel_generation, open_model_license, read_store, write_store
        ])
        .build(tauri::generate_context!())
        .expect("failed to start Tiny Robot");
    app.run(|app, event| {
        if let RunEvent::Exit = event {
            let host = app.state::<Host>();
            host.shutdown.cancel();
            host.operations.cancel_all();
            if let Err(reason) = host.job.terminate() {
                eprintln!("Runtime shutdown: {reason}");
            }
            if let Ok(mut slot) = host.runtime.try_lock() {
                if let Some(r) = slot.take() { tauri::async_runtime::block_on(r.stop()); }
            };
        }
    });
}
