# Tiny Robot

A local desktop game about giving a robot clear instructions. This repository contains the complete migrated product plan and a **P0 developer scaffold**, not the finished game.

The app uses React, strict TypeScript, PixiJS and Tauri. It currently shows the **P2 visual proof**: the styled isometric first room, where a scripted question and either of two scripted deliveries play out with Play, Stop, Step, 1x/2x speed, Reset and a reduced-motion option. A deterministic simulator decides every step; the renderer only animates committed steps. The app itself has no model runtime, prompt input, persistence or telemetry.

P1 inference-proof work adds the model contract without connecting it to the app: a strict reply parser, an allowlisted request builder, an attempt lifecycle reducer, and a developer-only command-line smoke run that drives a pinned local llama.cpp server with pinned Qwen3 weights. Runtime and model files download only through an explicit developer command.

## Run

Use Node 24.14.1 and npm 11 (recorded package manager: 11.11.0).

```sh
npm ci
npm run check
npm run fixture
npm run dev
```

Open the local URL printed by Vite for the browser fixture.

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
npm run build:desktop
```

The second command builds the native executable without an installer. Windows output: src-tauri/target/release/tiny-robot.exe. Packaging, signing and installers are later work.

## Project map

- [Complete plan](docs/plan/README.md): product direction, contracts, art reference and implementation sequence.
- [Verification record](docs/verification.md): checks actually run and platform gaps.
- [Agent guide](AGENTS.md): change locations and project boundaries.
- src/domain: pure simulation and deterministic routing.
- src/lessons: authored first room, scripted delivery and the model-visible observation builder.
- src/inference: reply contract and parser, decoding schema, request builder and prompt version.
- src/application: attempt lifecycle reducer with stale-reply rejection.
- src/rendering: PixiJS room scene and original code-drawn art (scene.ts), plus renderer-only projection and motion timing (motion.ts).
- src/ui: React play screen and the Pixi mount (RoomView.tsx).
- src-tauri: native shell with no custom commands or privileged capabilities.
- scripts: fixture run, pinned artifact fetch, P1 smoke harness and plan checks.
- tests: simulation, parser, request-allowlist, attempt-lifecycle and renderer-transition cases.

Untrusted model output enters only through parseReply in src/inference/contract.ts; TypeScript types alone are not that boundary.

## Migration

Copied the complete planning folder, including direction-a.png, from gecko-road-website into docs/plan. The incoming-file hashes and source revision are recorded in docs/plan-source.json, including that the latest planning updates were uncommitted in the source checkout. Those hashes describe the incoming snapshot; migration status notes were then updated here.

This repository is now the canonical home for Tiny Robot. The original website copy was retained. The website remains responsible for eventual public presentation.

## Next

P0's native window check passed (see the verification record). P1 is open. Gemma 4 E4B is the only candidate that asked clarifying questions without thinking mode. It passed every development case on CPU and GPU with prompt p1-dev-2, but that prompt's CPU latency is well above the Balanced target. A compact-output prompt (p1-dev-3) halved CPU latency but left 3 of 12 post-clarification plans incomplete, so it was rejected and p1-dev-2 stays. No Light-sized candidate asks without thinking. Under the October 24 game decision (turns, partial progress, score times a model difficulty multiplier), that makes Light a harder mode rather than a blocker; see docs/plan/DECISIONS.md. Decide how to meet the Balanced CPU latency target before closing P1. P2's visual proof is built and awaits Alex's review against direction A (see the verification record); P3 wires the model, prompt input, turns and score into this screen. Windows is the primary test platform; arrange a Linux desktop VM and macOS access before making cross-platform support claims. No fixed project effort caps apply. No public release or license has been selected by this scaffold.
