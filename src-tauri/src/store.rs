use serde::Serialize;
use std::fs;
use std::io::{ErrorKind, Write};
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

// `protected` lists records whose saved file could not be read or set aside
// this run. Writing them would replace data the player never saw, so writes
// to them are refused until the app restarts.
pub fn read(dir: &Path, name: &str, protected: &mut Vec<String>) -> Result<StoreRead, String> {
    let (main, backup, _) = paths(dir, name)?;
    let backup_text = || fs::read_to_string(&backup).ok().filter(|t| valid(t));
    let bytes = match fs::read(&main) {
        Ok(bytes) => bytes,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(StoreRead { json: backup_text(), notice: None }),
        Err(e) => {
            // Present but not readable now (locked or denied): leave it untouched.
            protected.push(name.into());
            let json = backup_text();
            let shown = if json.is_some() { "showing the previous backup" } else { "no backup was usable" };
            return Ok(StoreRead { json, notice: Some(format!("Saved progress could not be read ({e}); {shown}. New changes to it will not be saved until the app restarts.")) });
        }
    };
    if let Some(text) = String::from_utf8(bytes).ok().filter(|t| valid(t)) {
        return Ok(StoreRead { json: Some(text), notice: None });
    }
    // Keep the unreadable record for inspection instead of overwriting it.
    let json = backup_text();
    if fs::rename(&main, dir.join(format!("{name}.unreadable.json"))).is_err() {
        protected.push(name.into());
        return Ok(StoreRead { json, notice: Some("Saved progress was unreadable and could not be set aside; new changes to it will not be saved until the app restarts.".into()) });
    }
    let notice = if json.is_some() { "Saved progress was unreadable; restored the previous backup." } else { "Saved progress was unreadable and no backup was usable; starting fresh." };
    Ok(StoreRead { json, notice: Some(notice.into()) })
}

pub fn write(dir: &Path, name: &str, json: &str, protected: &[String]) -> Result<(), String> {
    if !valid(json) {
        return Err("Record is not valid JSON or is too large.".into());
    }
    let (main, backup, tmp) = paths(dir, name)?;
    if protected.iter().any(|p| p == name) {
        return Err("The saved file could not be read when the app started, so it was left unchanged. Restart the app to save again.".into());
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut file = fs::File::create(&tmp).map_err(|e| e.to_string())?;
    file.write_all(json.as_bytes()).and_then(|_| file.sync_all()).map_err(|e| e.to_string())?;
    drop(file);
    if main.exists() {
        fs::copy(&main, &backup).map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, &main).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::{read, write};
    use std::fs;

    fn scratch(label: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("tiny-robot-store-{label}-{}-{}", std::process::id(),
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir(&dir).unwrap();
        dir
    }

    #[test]
    fn missing_record_reads_the_backup_without_a_notice() {
        let dir = scratch("missing");
        let mut protected = Vec::new();
        assert!(read(&dir, "sessions", &mut protected).unwrap().json.is_none());
        fs::write(dir.join("sessions.bak.json"), "{\"v\":1}").unwrap();
        let r = read(&dir, "sessions", &mut protected).unwrap();
        assert_eq!(r.json.as_deref(), Some("{\"v\":1}"));
        assert!(r.notice.is_none() && protected.is_empty());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn non_utf8_record_is_set_aside_and_never_copied_over_the_backup() {
        let dir = scratch("utf8");
        fs::write(dir.join("sessions.json"), b"{\"v\":\xff}").unwrap();
        fs::write(dir.join("sessions.bak.json"), "{\"v\":1}").unwrap();
        let mut protected = Vec::new();
        let r = read(&dir, "sessions", &mut protected).unwrap();
        assert_eq!(r.json.as_deref(), Some("{\"v\":1}"));
        assert!(r.notice.unwrap().contains("restored the previous backup"));
        assert_eq!(fs::read(dir.join("sessions.unreadable.json")).unwrap(), b"{\"v\":\xff}");
        write(&dir, "sessions", "{\"v\":2}", &protected).unwrap();
        assert_eq!(fs::read_to_string(dir.join("sessions.json")).unwrap(), "{\"v\":2}");
        assert_eq!(fs::read_to_string(dir.join("sessions.bak.json")).unwrap(), "{\"v\":1}");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn record_that_cannot_be_read_is_protected_from_later_writes() {
        let dir = scratch("denied");
        // A directory in the record's place fails to read with an error other than NotFound.
        fs::create_dir(dir.join("progress.json")).unwrap();
        fs::write(dir.join("progress.bak.json"), "{\"v\":1}").unwrap();
        let mut protected = Vec::new();
        let r = read(&dir, "progress", &mut protected).unwrap();
        assert_eq!(r.json.as_deref(), Some("{\"v\":1}"));
        assert!(r.notice.unwrap().contains("will not be saved"));
        assert_eq!(protected, vec!["progress".to_string()]);
        assert!(write(&dir, "progress", "{\"v\":2}", &protected).is_err());
        assert_eq!(fs::read_to_string(dir.join("progress.bak.json")).unwrap(), "{\"v\":1}");
        assert!(dir.join("progress.json").is_dir());
        write(&dir, "sessions", "{\"v\":2}", &protected).unwrap();
        fs::remove_dir_all(dir).unwrap();
    }

    // A transient lock (for example a scanner) at startup must not let a later
    // write replace the newer saved record with state built from the backup.
    #[cfg(windows)]
    #[test]
    fn record_locked_at_startup_stays_unchanged_after_the_lock_ends() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = scratch("locked");
        fs::write(dir.join("sessions.json"), "{\"v\":3}").unwrap();
        fs::write(dir.join("sessions.bak.json"), "{\"v\":2}").unwrap();
        let lock = fs::OpenOptions::new().read(true).share_mode(0).open(dir.join("sessions.json")).unwrap();
        let mut protected = Vec::new();
        let r = read(&dir, "sessions", &mut protected).unwrap();
        drop(lock);
        assert_eq!(r.json.as_deref(), Some("{\"v\":2}"));
        assert!(write(&dir, "sessions", "{\"v\":4}", &protected).is_err());
        assert_eq!(fs::read_to_string(dir.join("sessions.json")).unwrap(), "{\"v\":3}");
        assert_eq!(fs::read_to_string(dir.join("sessions.bak.json")).unwrap(), "{\"v\":2}");
        fs::remove_dir_all(dir).unwrap();
    }
}
