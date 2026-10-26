# Tiny Robot

A local desktop game about giving a robot clear instructions. This repository contains the complete migrated product plan and a **private P4 build of all three lessons**, not the finished game. P3 (lesson 1) is accepted; P4 awaits Alex's review.

The app uses React, strict TypeScript, PixiJS and Tauri. The desktop app plays three lessons in one room, chosen with the lesson picker: 1 "Be specific", 2 "State constraints" (deliver without entering a marked strip) and 3 "Ask when information is missing" (deliver to the dock on a private task card). It uses a real local model: on the player's explicit Download it fetches Gemma 4 E4B (5.15 GB, pinned URL, length and SHA-256 checked), starts the bundled llama.cpp server (Vulkan first, processor fallback), and runs turns. Each Run is one turn; the robot may ask a clarifying question; the room keeps partial progress until Reset; a met goal scores max(100, 1000 - 200 x (turns - 1)) x the model multiplier (1.0 for now). Each lesson's private evaluator judges the whole session (lesson 2 fails once any committed step enters the strip; lesson 3 records question use separately from delivery). Finished turns and the best score per lesson are saved locally, and saved turns replay without the model with their own lesson, goal and results. A deterministic simulator decides every step; the renderer only animates committed steps. There is no telemetry or cloud fallback. In a plain browser the room renders but live play needs the desktop app.

A developer-only command-line smoke run (below) drives the same contract against pinned runtimes and models for model comparison.

## Run

Use Node 24.14.1 and npm 11 (recorded package manager: 11.11.0).

```sh
npm ci
npm run check
npm run fixture
npm run dev
```

Open the local URL printed by Vite for the browser room preview; use the desktop app for live play.

For a desktop window:

```sh
npm run dev:desktop
```

Desktop development needs Rust 1.99.1 plus the operating system prerequisites in the [Tauri setup guide](https://v2.tauri.app/start/prerequisites/): Windows C++ Build Tools and WebView2; Linux WebKitGTK/build libraries; macOS Xcode command-line tools. Rust is pinned by rust-toolchain.toml.

On the original Windows development machine, Rust was installed inside ignored .tools/cargo and .tools/rustup, without modifying system PATH. The desktop launcher detects that installation automatically. A new checkout needs its own Rust installation; .tools is not distributed.

## P1 local inference smoke run

Windows x64 only so far. The first command downloads about 17.3 GB of pinned artifacts listed in scripts/artifacts.ts (llama.cpp b11669 CPU and Vulkan builds; Qwen3 1.7B and 4B; Gemma 4 E2B and E4B, Granite 4.2 3B and Ministral 3 3B from their publishers' GGUF repositories) into ignored .tools/llama and models directories, verifying byte length and SHA-256 before use. Pass artifact IDs to fetch only some of them.

```sh
npm run fetch:artifacts
npm run smoke:inference -- --config balanced-vulkan,gemma4-e4b-vulkan
```

Without --config the smoke run uses every configuration; --mode on or --mode low runs the labeled thinking experiments for families that support them. It writes a JSON report to output/. Its development cases live in scripts/p1-dev-cases.ts; they are a viability check, not the frozen qualification set.

## Build

```sh
npm run build
npm run test:native
npm run build:desktop
```

The native test command runs Rust regression tests; the desktop build command builds the native executable without an installer (Windows output: src-tauri/target/release/tiny-robot.exe). Both desktop builds bundle the llama.cpp runtimes from .tools/llama, so run `npm run fetch:artifacts -- llama-win-cpu-x64 llama-win-vulkan-x64` first (about 52 MB).

```sh
npm run package:windows
```

builds the private, unsigned per-user NSIS installer at src-tauri/target/release/bundle/nsis/. Windows SmartScreen warns about unsigned installers. Tauri's bundler fetches its NSIS tools on first use. Models are never bundled; the installed app keeps them in local app data (%LOCALAPPDATA%\com.geckoroad.tinyrobot\models) and saves in %APPDATA%\com.geckoroad.tinyrobot\save; uninstalling keeps both.

## Project map

- [Complete plan](docs/plan/README.md): product direction, contracts, art reference and implementation sequence.
- [Verification record](docs/verification.md): checks actually run and platform gaps.
- [P3 beginner observation](docs/p3-observation.md): session record and P3 founder acceptance.
- [Agent guide](AGENTS.md): change locations and project boundaries.
- src/domain: pure simulation and deterministic routing.
- src/lessons: the lesson registry, lessons 1-3 (room, player goal, private evaluator and card, authored turn feedback) and the model-visible observation builder.
- src/inference: reply contract and parser, compact decoding grammar, request builder and prompt version, and the typed native host adapter (host.ts).
- src/application: attempt lifecycle reducer with stale-reply rejection, cumulative session facts (facts.ts), and the score formula.
- src/storage: versioned saved turns (P3 version 1 and P4 evidence version 2) and best scores, evidence and trace checks, and replay.
- src/rendering: PixiJS room scene and original code-drawn art (scene.ts), plus renderer-only projection and motion timing (motion.ts).
- src/ui: React model setup and play screen, and the Pixi mount (RoomView.tsx).
- src-tauri: native host. Narrow commands for the bundled catalog, model download and verification, runtime start/stop and generation, and two named save records; single-instance lock; Windows job object so the runtime never outlives the app.
- scripts: fixture run for all lessons, pinned artifact fetch, smoke harness with the P1 and P4 development sets (`--set p4`) and plan checks.
- tests: simulation, parser, grammar, request-allowlist, attempt-lifecycle, lesson feedback and score, saved-record and renderer-transition cases.

Untrusted model output enters only through parseReply in src/inference/contract.ts; TypeScript types alone are not that boundary.

Saved JSON is validated before display or replay; malformed entries are skipped with a notice. Reloading the same model after a runtime failure keeps the room and turn count. Artifact verification streams existing model files, including files larger than 2 GiB.

## Closing the game

Closing the Windows game stops its local model server and WebView processes,
releasing their process memory and GPU allocations. Startup and reply work are
cancelled too; there is no tray/background inference mode. Downloaded models and
saved turns stay on disk. Windows can retain system-managed file cache after exit;
that is separate from a live model process. See the verification record for the
normal-close, forced-exit and startup-close checks and their limits.

## Migration

Copied the complete planning folder, including direction-a.png, from gecko-road-website into docs/plan. The incoming-file hashes and source revision are recorded in docs/plan-source.json, including that the latest planning updates were uncommitted in the source checkout. Those hashes describe the incoming snapshot; migration status notes were then updated here.

This repository is now the canonical home for Tiny Robot. The original website copy was retained. The website remains responsible for eventual public presentation.

## Next

Alex fully accepted P3 on October 26: the private Windows lesson 1 prototype with Enter-to-send input, a fresh composer, compact prompt history and the shutdown cleanup fixes. P4 (lessons 2 and 3) is built and checked on Windows, including real E4B runs on both backends and the private installer; it awaits Alex's review (see [the P4 record](docs/verification.md#p4-lessons-2-and-3-october-26)). Network-disabled testing remains deferred/unverified; no additional beginner session is claimed. These evidence limits are retained under P3 acceptance. See [the acceptance record](docs/verification.md#p3-acceptance-october-26) for the exact accepted artifact and scope.

P0's native window check passed (see the verification record). P1 is open. Gemma 4 E4B is the only candidate that asked clarifying questions without thinking mode. It passed every development case on CPU and GPU with prompt p1-dev-2, but that prompt's CPU latency is well above the Balanced target. A compact-output prompt (p1-dev-3) halved CPU latency but left 3 of 12 post-clarification plans incomplete, so it was rejected and p1-dev-2 stays. A compact decoding grammar (no whitespace outside strings, prompt unchanged) then halved E4B CPU latency to a 6.1 s median and 11.1 s p95 with every case passing. Alex adopted that grammar as the shipped decoding and selected Gemma 4 E4B for P3. No Light-sized candidate asks without thinking. Under the October 24 game decision (turns, partial progress, score times a model difficulty multiplier), that makes Light a harder mode rather than a blocker; see docs/plan/DECISIONS.md. Decide how to meet the Balanced CPU latency target before closing P1. P2's visual proof passed Alex's direction A review on October 24. P3's lesson 1 loop is built and verified on Windows (see the verification record); Alex fully accepted P3 on October 26, with network-disabled testing still deferred and unverified. P4 adds lessons 2 and 3. Windows is the primary test platform; arrange a Linux desktop VM and macOS access before making cross-platform support claims. No fixed project effort caps apply. No public release or license has been selected by this scaffold.
