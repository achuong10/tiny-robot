# Install Tiny Robot

Tiny Robot is a free experimental Windows x64 preview. No account, Node, Rust, or developer tools are needed to play.

1. [Download the Windows installer](https://github.com/alx-chuong/tiny-robot/releases/download/v0.1.0-preview.1/Tiny-Robot-0.1.0-Windows-x64-Setup.exe). The [release page](https://github.com/alx-chuong/tiny-robot/releases/tag/v0.1.0-preview.1) contains notes and SHA-256 checksums. This preview is unsigned; Windows may show an unknown-publisher warning. Install only if you trust this release. Do not disable Windows security protections.
2. Run setup, then open Tiny Robot. The installer includes the app, Microsoft C++ libraries, and CPU/Vulkan AI runtimes. Setup may need internet to install Microsoft WebView2 if it is missing.
3. Choose **Download** for Gemma 4 E4B (5.15 GB), or open **Models** for the Qwen3 4B comparison candidate (2.50 GB). These are separate, explicit downloads; neither model is included in the installer. Their license notices appear in the app. Allow additional disk space for the app and model.
4. Load the model, read level 1's goal, and try: **Pick up Red cube A and place it on Dock 1. Leave Blue cube B where it is.** Inspect the result, revise your wording, or select another level. A clear instruction can still produce a model mistake.

## Requirements and limits

Tested on one Windows 11 x64 desktop with CPU and Vulkan graphics runtimes. Performance and model loading on other hardware, low-memory PCs, and clean-machine installation remain unverified. macOS, Linux, and Windows ARM installers are not provided. This is a preview, not a compatibility guarantee.

After setup and model download, inference runs locally. Prompts and saves remain on your computer; there is no account, telemetry, or cloud fallback. Windows and WebView2 may make their own network requests. Full network-disabled acceptance remains unverified. See [verification](verification.md).

If Vulkan cannot start, the app tries the bundled CPU runtime. CPU inference can be slow. Use **Stop** to cancel a run; close the app to stop its runtime. For download or loading errors, retain the displayed error and [report an issue](https://github.com/alx-chuong/tiny-robot/issues) with your Windows version and hardware. Do not include private prompts or save files unless you intend to share them.

## Updates and removal

Check [GitHub Releases](https://github.com/alx-chuong/tiny-robot/releases) for updates; this preview has no automatic updater. Install the newer official installer when available.

Uninstall through Windows Settings. Uninstall retains models in `%LOCALAPPDATA%\com.geckoroad.tinyrobot\models` and saves in `%APPDATA%\com.geckoroad.tinyrobot\save`. Back up saves before manually removing retained data.

Official releases may be installed and run for your own use. The [source](https://github.com/alx-chuong/tiny-robot) is available for inspection with an all-rights-reserved notice, not an open-source reuse license. Third-party components retain their own terms; the installation includes `LICENSE.txt`, `THIRD-PARTY-NOTICES.txt`, and `DEPENDENCY-NOTICES.txt`.
