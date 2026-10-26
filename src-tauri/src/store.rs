use serde::Serialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

// Versioned local JSON records with atomic replacement and one backup.
// Only these record names exist; the frontend cannot name a path.
const NAMES: &[&str] = &["progress", "sessions", "settings", "comparisons"];
const MAX_BYTES: usize = 4 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreRead {
    pub json: Option<String>,
    pub notice: Option<String>,
}

fn paths(dir: &Path, name: &str) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    if !NAMES.contains(&name) {
        return Err(format!("Unknown record {name}."));
    }
    Ok((dir.join(format!("{name}.json")), dir.join(format!("{name}.bak.json")), dir.join(format!("{name}.tmp"))))
}

fn valid(text: &str) -> bool {
    text.len() <= MAX_BYTES && serde_json::from_str::<serde_json::Value>(text).is_ok()
}

pub fn read(dir: &Path, name: &str) -> Result<StoreRead, String> {
    let (main, backup, _) = paths(dir, name)?;
    let main_text = fs::read_to_string(&main).ok();
    if let Some(text) = &main_text {
        if valid(text) {
            return Ok(StoreRead { json: Some(text.clone()), notice: None });
        }
    }
    let backup_text = fs::read_to_string(&backup).ok().filter(|t| valid(t));
    if main_text.is_some() {
        // Keep the unreadable record for inspection instead of overwriting it.
        let kept = dir.join(format!("{name}.unreadable.json"));
        let _ = fs::rename(&main, &kept);
        let notice = if backup_text.is_some() { "Saved progress was unreadable; restored the previous backup." } else { "Saved progress was unreadable and no backup was usable; starting fresh." };
        return Ok(StoreRead { json: backup_text, notice: Some(notice.into()) });
    }
    Ok(StoreRead { json: backup_text, notice: None })
}

pub fn write(dir: &Path, name: &str, json: &str) -> Result<(), String> {
    if !valid(json) {
        return Err("Record is not valid JSON or is too large.".into());
    }
    let (main, backup, tmp) = paths(dir, name)?;
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut file = fs::File::create(&tmp).map_err(|e| e.to_string())?;
    file.write_all(json.as_bytes()).and_then(|_| file.sync_all()).map_err(|e| e.to_string())?;
    drop(file);
    if main.exists() {
        fs::copy(&main, &backup).map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, &main).map_err(|e| e.to_string())
}
