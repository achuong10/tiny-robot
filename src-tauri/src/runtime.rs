use crate::catalog::Model;
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::{Child, Command};
use tokio_util::sync::CancellationToken;

// The owned llama.cpp server: bundled binary, verified model inside app
// storage, loopback only, per-run key, stripped environment, no web UI, no
// downloads, no tools. The host is its only caller.

const CONTEXT: &str = "4096";
const HEALTH_TIMEOUT: Duration = Duration::from_secs(120);
const GENERATE_TIMEOUT: Duration = Duration::from_secs(60);
const CANCEL_GRACE: Duration = Duration::from_secs(3);
const MAX_REPLY_BYTES: usize = 16 * 1024;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    pub model_id: String,
    pub session_id: String,
    pub backend: String,
    pub load_ms: u64,
    pub fallback_reason: Option<String>,
}

pub struct Runtime {
    child: Child,
    pub port: u16,
    pub key: String,
    pub info: RuntimeInfo,
}

impl Runtime {
    pub async fn stop(mut self) {
        let _ = self.child.start_kill();
        let _ = tokio::time::timeout(Duration::from_secs(5), self.child.wait()).await;
    }
}

fn random_hex(bytes: usize) -> String {
    let mut buf = vec![0u8; bytes];
    getrandom::fill(&mut buf).expect("system randomness");
    hex::encode(buf)
}

fn free_port() -> Result<u16, String> {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    listener.local_addr().map(|a| a.port()).map_err(|e| e.to_string())
}

// Only these variables reach the runtime: no inherited LLAMA_ARG_* or HF_*
// settings can enable tools, agents, downloads or other surfaces.
fn runtime_env(key: &str) -> Vec<(String, String)> {
    let mut env = vec![("LLAMA_API_KEY".to_string(), key.to_string())];
    #[cfg(windows)]
    {
        let root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into());
        env.push(("PATH".into(), format!("{root}\\System32")));
        env.push(("SystemRoot".into(), root.clone()));
        env.push(("WINDIR".into(), root));
        for name in ["TEMP", "TMP"] {
            env.push((name.into(), std::env::var(name).unwrap_or_default()));
        }
    }
    env
}

pub fn local_client() -> reqwest::Client {
    reqwest::Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none()).build().expect("local client")
}

pub async fn start(job: &crate::job::Job, runtime_dir: &Path, model_path: &Path, model: &Model, backend: &str, http: &reqwest::Client, cancel: CancellationToken) -> Result<Runtime, String> {
    let started = Instant::now();
    if cancel.is_cancelled() { return Err("Model loading cancelled.".into()); }
    let exe = runtime_dir.join(if cfg!(windows) { "llama-server.exe" } else { "llama-server" });
    if !exe.exists() {
        return Err(format!("The bundled {backend} runtime is missing."));
    }
    let key = random_hex(32);
    let port = free_port()?;
    let device: &[&str] = if backend == "vulkan" { &["-ngl", "999", "-dev", "Vulkan0"] } else { &["-ngl", "0"] };
    let mut command = Command::new(&exe);
    command
        .arg("-m").arg(model_path)
        .args(["--host", "127.0.0.1", "--port", &port.to_string(), "-c", CONTEXT, "-np", "1", "--no-webui", "--offline", "--timeout", "120"])
        .args(device)
        // Gemma 4 opens a hidden thought channel before constrained JSON unless the budget is zero.
        .args(["--reasoning", "off", "--reasoning-budget", "0"])
        .env_clear()
        .envs(runtime_env(&key))
        .current_dir(runtime_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    let mut child = command.spawn().map_err(|e| format!("Could not start the {backend} runtime: {e}"))?;
    if let Err(reason) = job.assign(&child) {
        // Never keep a model process whose crash cleanup is not guaranteed.
        let _ = child.kill().await;
        return Err(reason);
    }
    let log = Arc::new(Mutex::new(VecDeque::<String>::new()));
    for stream in [child.stdout.take().map(|s| Box::new(s) as Box<dyn tokio::io::AsyncRead + Unpin + Send>),
                   child.stderr.take().map(|s| Box::new(s) as Box<dyn tokio::io::AsyncRead + Unpin + Send>)].into_iter().flatten() {
        let log = log.clone();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stream).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let mut log = log.lock().unwrap();
                log.push_back(line);
                if log.len() > 40 { log.pop_front(); }
            }
        });
    }
    let base = format!("http://127.0.0.1:{port}");
    let tail = |log: &Arc<Mutex<VecDeque<String>>>| log.lock().unwrap().iter().rev().take(3).cloned().collect::<Vec<_>>().join(" | ");
    loop {
        if let Ok(Some(status)) = child.try_wait() {
            return Err(format!("The {backend} runtime exited during load ({status}): {}", tail(&log)));
        }
        if started.elapsed() > HEALTH_TIMEOUT {
            let _ = child.kill().await;
            return Err(format!("The {backend} runtime did not become ready within {} s.", HEALTH_TIMEOUT.as_secs()));
        }
        let ok = tokio::select! {
            _ = cancel.cancelled() => { let _ = child.kill().await; return Err("Model loading cancelled.".into()); }
            result = http.get(format!("{base}/health")).timeout(Duration::from_secs(1)).send() => result.map(|r| r.status().is_success()).unwrap_or(false),
        };
        if ok { break; }
        tokio::time::sleep(Duration::from_millis(150)).await;
    }
    let mut runtime = Runtime { child, port, key, info: RuntimeInfo {
        model_id: model.id.into(), session_id: random_hex(8), backend: backend.into(), load_ms: 0, fallback_reason: None } };
    // Ready means a bounded constrained reply came back intact.
    let probe = generate(runtime.port, &runtime.key, http, model, &[Message { role: "user".into(), content: "Reply with {\"ok\":true}".into() }],
        r#"root ::= "{\"ok\":true}""#, 16, cancel.clone()).await;
    if probe.status != "ok" || probe.content != "{\"ok\":true}" {
        runtime.stop().await;
        return Err(format!("The {backend} runtime failed its readiness check: {}", probe.error.unwrap_or(probe.content)));
    }
    runtime.info.load_ms = started.elapsed().as_millis() as u64;
    Ok(runtime)
}

#[derive(Deserialize, Clone)]
pub struct Message {
    pub role: String,
    pub content: String,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GenerateResult {
    pub status: &'static str, // ok | cancelled | timeout | error
    pub content: String,
    pub error: Option<String>,
    pub ms: u64,
    pub first_token_ms: Option<u64>,
    pub prompt_tokens: Option<u64>,
    pub completion_tokens: Option<u64>,
}

pub async fn generate(port: u16, key: &str, http: &reqwest::Client, model: &Model, messages: &[Message], grammar: &str, max_tokens: u32, cancel: CancellationToken) -> GenerateResult {
    let started = Instant::now();
    let s = model.settings;
    let body = json!({
        "messages": messages.iter().map(|m| json!({ "role": m.role, "content": m.content })).collect::<Vec<_>>(),
        "max_tokens": max_tokens, "stream": true, "stream_options": { "include_usage": true },
        "temperature": s.temperature, "top_p": s.top_p, "top_k": s.top_k, "min_p": s.min_p,
        "grammar": grammar, "chat_template_kwargs": { "enable_thinking": false },
    });
    let mut result = GenerateResult { status: "ok", ..Default::default() };
    let work = stream(port, key, http, body, &mut result, started);
    let outcome = tokio::select! {
        r = work => r,
        _ = cancel.cancelled() => Err("cancelled"),
        _ = tokio::time::sleep(GENERATE_TIMEOUT) => Err("timeout"),
    };
    if let Err(kind) = outcome {
        match kind {
            "cancelled" | "timeout" => { result.status = if kind == "cancelled" { "cancelled" } else { "timeout" }; }
            _ => { result.status = "error"; if result.error.is_none() { result.error = Some(kind.into()); } }
        }
    }
    result.ms = started.elapsed().as_millis() as u64;
    result
}

async fn stream(port: u16, key: &str, http: &reqwest::Client, body: Value, result: &mut GenerateResult, started: Instant) -> Result<(), &'static str> {
    let response = http.post(format!("http://127.0.0.1:{port}/v1/chat/completions")).bearer_auth(key).json(&body).send().await
        .map_err(|e| { result.error = Some(format!("Could not reach the runtime: {e}")); "error" })?;
    if !response.status().is_success() {
        let status = response.status().as_u16();
        let text = response.text().await.unwrap_or_default();
        result.error = Some(format!("Runtime error {status}: {}", text.chars().take(200).collect::<String>()));
        return Err("error");
    }
    let mut bytes = response.bytes_stream();
    let mut buffer = EventBuffer::default();
    while let Some(chunk) = bytes.next().await {
        let chunk = chunk.map_err(|e| { result.error = Some(format!("Runtime stream failed: {e}")); "error" })?;
        let events = buffer.push(&chunk).map_err(|message| { result.error = Some(message.into()); "error" })?;
        for event in events {
            for line in event.lines() {
                let Some(data) = line.strip_prefix("data: ") else { continue };
                if data == "[DONE]" { continue; }
                let Ok(value) = serde_json::from_str::<Value>(data) else { continue };
                if let Some(message) = value.pointer("/error/message").and_then(Value::as_str) {
                    result.error = Some(message.chars().take(200).collect());
                    return Err("error");
                }
                if let Some(text) = value.pointer("/choices/0/delta/content").and_then(Value::as_str) {
                    result.first_token_ms.get_or_insert(started.elapsed().as_millis() as u64);
                    result.content.push_str(text);
                    if result.content.len() > MAX_REPLY_BYTES {
                        result.error = Some("Reply is oversized.".into());
                        return Err("error");
                    }
                }
                if let Some(usage) = value.get("usage") {
                    result.prompt_tokens = usage.get("prompt_tokens").and_then(Value::as_u64);
                    result.completion_tokens = usage.get("completion_tokens").and_then(Value::as_u64);
                }
            }
        }
    }
    Ok(())
}

// HTTP chunks can end inside a UTF-8 character. Decode only complete SSE
// events, so a split character is never replaced with U+FFFD.
#[derive(Default)]
struct EventBuffer {
    bytes: Vec<u8>,
}

impl EventBuffer {
    fn push(&mut self, chunk: &[u8]) -> Result<Vec<String>, &'static str> {
        self.bytes.extend_from_slice(chunk);
        let mut events = Vec::new();
        loop {
            let boundary = self.bytes.windows(2).position(|w| w == b"\n\n").map(|i| (i, 2));
            let crlf = self.bytes.windows(4).position(|w| w == b"\r\n\r\n").map(|i| (i, 4));
            let Some((end, len)) = boundary.into_iter().chain(crlf).min_by_key(|(i, _)| *i) else { break };
            let event = self.bytes.drain(..end + len).collect::<Vec<_>>();
            events.push(String::from_utf8(event).map_err(|_| "Runtime stream contains invalid UTF-8.")?);
        }
        if self.bytes.len() > 64 * 1024 { return Err("Runtime stream event is oversized."); }
        Ok(events)
    }
}

#[cfg(test)]
mod tests {
    use super::EventBuffer;

    #[test]
    fn preserves_unicode_at_every_chunk_boundary() {
        for ending in ["\n\n", "\r\n\r\n"] {
            let text = format!("data: {{\"choices\":[{{\"delta\":{{\"content\":\"café 🤖 東京\"}}}}]}}{ending}data: [DONE]{ending}");
            for split in 0..=text.len() {
                let mut buffer = EventBuffer::default();
                let mut events = buffer.push(&text.as_bytes()[..split]).unwrap();
                events.extend(buffer.push(&text.as_bytes()[split..]).unwrap());
                assert_eq!(events.concat(), text, "split at {split}");
                assert_eq!(events.len(), 2);
                assert!(buffer.bytes.is_empty());
            }
            let mut buffer = EventBuffer::default();
            let events: Vec<_> = text.as_bytes().iter().flat_map(|b| buffer.push(&[*b]).unwrap()).collect();
            assert_eq!(events.concat(), text);
        }
    }

    #[test]
    fn rejects_invalid_utf8_and_unbounded_events() {
        assert!(EventBuffer::default().push(b"data: \xff\n\n").is_err());
        assert!(EventBuffer::default().push(&vec![b'x'; 64 * 1024 + 1]).is_err());
    }
}

// After a cancel or timeout, confirm the slot actually stopped decoding.
pub async fn slot_idle(port: u16, key: &str, http: &reqwest::Client) -> bool {
    let deadline = Instant::now() + CANCEL_GRACE;
    while Instant::now() < deadline {
        let busy = http.get(format!("http://127.0.0.1:{port}/slots")).bearer_auth(key).timeout(Duration::from_secs(1)).send().await.ok();
        if let Some(r) = busy {
            if let Ok(slots) = r.json::<Vec<Value>>().await {
                if slots.iter().all(|s| s.get("is_processing").and_then(Value::as_bool) != Some(true)) {
                    return true;
                }
            }
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    false
}
