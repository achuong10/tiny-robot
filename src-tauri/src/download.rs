use crate::catalog::Model;
use futures_util::StreamExt;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncWriteExt;
use tokio_util::sync::CancellationToken;

// Catalog-bound model download: fixed origin and redirect hosts, temporary
// app-owned file, length and SHA-256 check, then an atomic move. Partial bytes
// are removed on any failure or cancel; downloads restart rather than resume.

const HEADROOM: u64 = 512 * 1024 * 1024;

pub fn client() -> reqwest::Client {
    let policy = reqwest::redirect::Policy::custom(|attempt| {
        let host = attempt.url().host_str().unwrap_or("").to_string();
        let allowed = attempt.url().scheme() == "https"
            && (host == "huggingface.co" || host.ends_with(".huggingface.co") || host.ends_with(".hf.co"));
        if attempt.previous().len() >= 5 {
            attempt.error("too many redirects")
        } else if allowed {
            attempt.follow()
        } else {
            attempt.error(format!("redirect to an unexpected host: {host}"))
        }
    });
    reqwest::Client::builder()
        .redirect(policy)
        .https_only(true)
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .build()
        .expect("download client")
}

pub fn model_path(models: &Path, model: &Model) -> PathBuf {
    models.join(model.file)
}
fn marker_path(models: &Path, model: &Model) -> PathBuf {
    models.join(format!("{}.verified", model.file))
}

// Installed means the file has the pinned length and a marker written after
// its SHA-256 matched. A full re-hash on every launch would take seconds.
pub fn installed(models: &Path, model: &Model) -> bool {
    let len_ok = std::fs::metadata(model_path(models, model)).map(|m| m.len() == model.bytes).unwrap_or(false);
    len_ok && std::fs::read_to_string(marker_path(models, model)).map(|s| s.trim() == model.sha256).unwrap_or(false)
}

pub fn remove(models: &Path, model: &Model) -> Result<(), String> {
    for path in [marker_path(models, model), model_path(models, model)] {
        if path.exists() {
            std::fs::remove_file(&path).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Progress {
    id: &'static str,
    received: u64,
    total: u64,
    stage: &'static str,
}

pub async fn download(app: &AppHandle, http: &reqwest::Client, models: &Path, model: &'static Model, cancel: CancellationToken) -> Result<(), String> {
    tokio::fs::create_dir_all(models).await.map_err(|e| e.to_string())?;
    let partial = models.join(format!("{}.partial", model.file));
    let _ = tokio::fs::remove_file(&partial).await;
    let free = fs4::available_space(models).map_err(|e| format!("Could not check free disk space: {e}"))?;
    if free < model.bytes + HEADROOM {
        return Err(format!("Not enough free disk space: {:.1} GB needed, {:.1} GB free.",
            (model.bytes + HEADROOM) as f64 / 1e9, free as f64 / 1e9));
    }
    let result = tokio::select! {
        r = fetch(app, http, &partial, model) => r,
        _ = cancel.cancelled() => Err("Download cancelled.".into()),
    };
    if let Err(e) = result {
        let _ = tokio::fs::remove_file(&partial).await;
        return Err(e);
    }
    tokio::fs::rename(&partial, model_path(models, model)).await.map_err(|e| e.to_string())?;
    tokio::fs::write(marker_path(models, model), model.sha256).await.map_err(|e| e.to_string())
}

async fn fetch(app: &AppHandle, http: &reqwest::Client, partial: &Path, model: &'static Model) -> Result<(), String> {
    let response = http.get(model.url).send().await.map_err(|e| format!("Connection failed: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("Download failed: HTTP {}", response.status().as_u16()));
    }
    if let Some(len) = response.content_length() {
        if len != model.bytes {
            return Err(format!("The server offered {len} bytes; the catalog expects {}.", model.bytes));
        }
    }
    let mut file = tokio::fs::File::create(partial).await.map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let (mut received, mut last) = (0u64, Instant::now());
    let mut stream = response.bytes_stream();
    let emit = |received: u64, stage: &'static str| {
        let _ = app.emit("download-progress", Progress { id: model.id, received, total: model.bytes, stage });
    };
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| format!("Connection lost: {e}"))?;
        received += chunk.len() as u64;
        if received > model.bytes {
            return Err("The server sent more bytes than the catalog expects.".into());
        }
        hasher.update(&chunk);
        file.write_all(&chunk).await.map_err(|e| format!("Could not write the model file: {e}"))?;
        if last.elapsed() >= Duration::from_millis(250) {
            last = Instant::now();
            emit(received, "downloading");
        }
    }
    emit(received, "verifying");
    finish(file).await?;
    let digest = hex::encode(hasher.finalize());
    if received != model.bytes || digest != model.sha256 {
        return Err("The downloaded file did not match the catalog checksum.".into());
    }
    Ok(())
}

// Writes finish on a background thread. Only flush returns the error of the
// last one; sync_all alone would report a short file as saved.
async fn finish(mut file: tokio::fs::File) -> Result<(), String> {
    file.flush().await.map_err(|e| format!("Could not write the model file: {e}"))?;
    file.sync_all().await.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    // Windows refuses a write to a range another handle has locked, but still
    // syncs the file, so the failed write is the only sign of the missing bytes.
    #[cfg(windows)]
    #[tokio::test(flavor = "current_thread")]
    async fn a_failed_last_write_is_reported_instead_of_a_saved_file() {
        use tokio::io::AsyncWriteExt;
        let path = std::env::temp_dir().join(format!("tiny-robot-write-{}-{}", std::process::id(),
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        let mut file = tokio::fs::File::create(&path).await.unwrap();
        let other = std::fs::OpenOptions::new().write(true).open(&path).unwrap();
        other.lock().unwrap();
        file.write_all(b"last chunk").await.unwrap();
        let finished = super::finish(file).await;
        drop(other);
        let written = std::fs::metadata(&path).unwrap().len();
        std::fs::remove_file(&path).unwrap();
        assert_eq!(written, 0);
        assert!(finished.unwrap_err().starts_with("Could not write the model file: "));
    }

    #[test]
    fn removal_is_scoped_to_the_catalog_model_and_keeps_saved_records() {
        let root = std::env::temp_dir().join(format!("tiny-robot-remove-{}-{}", std::process::id(),
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir(&root).unwrap();
        let model = &crate::catalog::CATALOG[0];
        let weights = super::model_path(&root, model);
        let marker = super::marker_path(&root, model);
        std::fs::write(&weights, b"test weights").unwrap();
        std::fs::write(&marker, model.sha256).unwrap();
        let saved = root.join("comparisons.json");
        std::fs::write(&saved, b"saved pair").unwrap();
        super::remove(&root, model).unwrap();
        super::remove(&root, model).unwrap();
        assert!(!weights.exists() && !marker.exists());
        assert_eq!(std::fs::read(&saved).unwrap(), b"saved pair");
        std::fs::remove_file(saved).unwrap();
        std::fs::remove_dir(root).unwrap();
    }
}
