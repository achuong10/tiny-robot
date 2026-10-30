// Only a player's catalog selection can open a license page. IPC never accepts
// a URL, path or process argument, and this is separate from model inference.
fn target(id: &str) -> Result<&'static str, String> {
    crate::catalog::find(id).map(|m| m.license_url).ok_or_else(|| format!("Unknown model {id}."))
}

pub async fn open(id: &str) -> Result<(), String> {
    let url = target(id)?;
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || open_windows(url)).await.map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        // Keep the desktop session environment for its browser/DBus handler.
        // These launchers receive one fixed HTTPS URL as a single argument.
        let launcher = if cfg!(target_os = "macos") { "/usr/bin/open" } else { "xdg-open" };
        let status = tokio::process::Command::new(launcher).arg(url)
            .stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null())
            .status().await.map_err(|e| format!("Could not open the browser: {e}"))?;
        if status.success() { Ok(()) } else { Err("Could not open the browser. Check your default browser setting.".into()) }
    }
}

#[cfg(windows)]
fn open_windows(url: &str) -> Result<(), String> {
    use windows_sys::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE};
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let url: Vec<u16> = url.encode_utf16().chain(Some(0)).collect();
    // Shell handlers may use COM. This blocking worker owns a balanced COM
    // initialization rather than relying on the WebView's UI-thread apartment.
    let initialized = unsafe { CoInitializeEx(std::ptr::null(), (COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) as u32) };
    if initialized < 0 { return Err(format!("Could not initialize the browser launcher ({initialized}).")); }
    let result = unsafe {
        let result = ShellExecuteW(std::ptr::null_mut(), windows_sys::w!("open"), url.as_ptr(),
            std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) as isize;
        CoUninitialize();
        result
    };
    if result > 32 { Ok(()) } else { Err(format!("Could not open the browser (code {result}). Check your default browser setting.")) }
}

#[cfg(test)]
mod tests {
    #[test]
    fn resolves_only_bundled_catalog_license_pages() {
        for model in crate::catalog::CATALOG {
            assert_eq!(super::target(model.id).unwrap(), model.license_url);
            assert!(model.license_url.starts_with("https://huggingface.co/"));
        }
    }

    #[tokio::test]
    async fn rejects_urls_paths_and_unknown_ids_before_opening_anything() {
        for id in ["", "unknown", "https://example.com/", "file:///C:/test", "C:\\Windows\\System32\\cmd.exe", "gemma-4-e4b-it-qat-q4_0&calc"] {
            assert!(super::open(id).await.unwrap_err().starts_with("Unknown model"));
        }
    }
}
