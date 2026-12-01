# Development

## Prerequisites

- Node 24.14.1 and npm 11; the recorded npm version is 11.11.0.
- For native development: Rust 1.99.1, pinned by `rust-toolchain.toml`, and the [Tauri platform prerequisites](https://v2.tauri.app/start/prerequisites/).
- Windows native builds need C++ Build Tools and WebView2. Linux/macOS remain unverified targets and have no pinned runtime artifacts in this repository.

```sh
npm ci
npm run check
npm run build
npm run fixture
npm run dev
```

Vite prints its local URL. The browser renders the production room and controls but cannot perform live inference. `fixture` runs scripted deterministic checks, including every puzzle; it is not a model benchmark.

Run commands from the repository root. Generated tools, runtime binaries and models are ignored; a clone contains source only. See [verification](verification.md) for tested configurations and limits.

## Native Windows development

The desktop build bundles the CPU and Vulkan llama.cpp runtimes. Fetching them is an explicit network action of approximately 52 MB:

```sh
npm run fetch:artifacts -- llama-win-cpu-x64 llama-win-vulkan-x64
npm run dev:desktop
```

The launcher uses a normal Rust installation, or a repository-local installation under ignored `.tools/cargo` and `.tools/rustup` when present. A fresh clone does not contain those tools.

In the app, choose Download for a catalog model, then load it. Gemma 4 E4B needs approximately 5.15 GB of download space; Qwen3 4B needs approximately 2.50 GB. Neither model is bundled. The host verifies byte length and SHA-256 before loading. It tries Vulkan first and falls back to CPU when readiness checks fail. No low-end hardware compatibility guarantee is established.

```sh
npm run test:native
npm run build:desktop
npm run package:windows
```

`build:desktop` builds without an installer. On Windows its output is `src-tauri/target/release/tiny-robot.exe`. `package:windows` builds an unsigned per-user NSIS installer under `src-tauri/target/release/bundle/nsis/`; first use may fetch Tauri's NSIS tools. The [Windows preview](install.md) is distributed through GitHub Releases; clean-machine compatibility remains unverified.

Windows build/dev commands first run `scripts/prepare-windows.mjs`. It locates the installed Visual Studio x64 C++ redistributables with `vswhere`, stages app-local DLLs under ignored `.tools/windows-crt`, and generates dependency notices from installed npm packages and locked Cargo metadata. The installer places the libraries beside the app and each runtime so a separate C++ runtime installation is not required. Keep Visual Studio redistributables serviced and rebuild releases to deliver updates. The helper fails on missing license texts; version-specific upstream notices are retained under `src-tauri/notices/licenses/`. Review those whenever dependencies change. Use licensed Visual Studio Build Tools and its redistribution terms. No binaries or generated notices belong in Git.

Models live in `%LOCALAPPDATA%\com.geckoroad.tinyrobot\models`; saves live in `%APPDATA%\com.geckoroad.tinyrobot\save`. Uninstall retains both. Closing the game stops inference and its child runtime; there is no background/tray inference mode.

## Real-model experiments

Developer artifacts are separate from the app's model directory. Artifact IDs, immutable URLs, byte lengths, and digests are in `scripts/artifacts.ts`. Fetch only the artifacts needed:

```sh
npm run fetch:artifacts -- llama-win-cpu-x64 llama-win-vulkan-x64 gemma-4-e4b-it-qat-q4_0 qwen3-4b-q4_k_m
npm run smoke:inference -- --set puzzles --config gemma4-e4b-vulkan,balanced-vulkan --repeats 1
```

The unrestricted `npm run fetch:artifacts` fetches approximately **7.70 GB**: the two catalog models and both Windows runtimes. Unknown artifact IDs are rejected before any download. The smoke command itself does not download missing artifacts.

| Set | Purpose |
| --- | --- |
| `basic` | Delivery, ambiguity, inability, and authored continuation |
| `clarification` | Levels 2–3: route constraints and destination questions |
| `instructions` (default) | Combined early-level cases with stricter inability and held-cube continuations |
| `advanced` | Levels 4–6 and constrained continuations |
| `curriculum` | Initial levels 7–20 development cases |
| `curriculum-coached` | Separately declared explicit staging following initial failures |
| `mechanics` | Equipment cases and earlier-room regressions |
| `puzzles` | 70 staged puzzles, 14 separate goal-only challenges, and two regressions |

Reports go to ignored `output/` and include failures, timings, settings, and source hashes. Preserve the distinction between initial and later coached cases. `--profile` skips security, cancellation, and restart probes and cannot establish a full smoke pass. Custom threads, temperature, prompt files, and thinking modes are labeled experiments.

Puzzle tuning is maintained by the explicit developer command `node scripts/author-puzzles.ts`. Its witnesses are development inputs; gameplay never executes a hidden solution script.

## Changes and validation

Keep world-to-model data in `src/lessons/observation.ts`. Prompt text changes in `src/inference/request.ts` require a `PROMPT_VERSION` bump. Model replies propose actions; only the simulator mutates the world.

Run `npm run check` and `npm run build` after changes. Run native tests and desktop builds for native changes. Check the corresponding domain, inference, lifecycle, lesson, save, comparison, and rendering tests when those contracts change. Inspect rendered UI and keyboard use for interface changes. A browser build does not establish native packaging; scripted fixtures do not establish model capability.

Keep generated reports, runtime binaries, models, personal prompts, and local tools out of Git. Curated documentation screenshots belong under `docs/images/` with their capture context. Keep npm and Cargo lockfiles consistent with dependency changes.
