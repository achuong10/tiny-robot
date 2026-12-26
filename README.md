# Tiny Robot

[![Tests](https://github.com/alx-chuong/tiny-robot/actions/workflows/tests.yml/badge.svg)](https://github.com/alx-chuong/tiny-robot/actions/workflows/tests.yml)

A local AI puzzle game about giving clear instructions, checking the result, and trying again.

An independent project showcased by [Gecko Road](https://geckoroad.com/projects/tiny-robot/).

Tell a robot which cubes to deliver, explain the constraints, and watch a local language model propose its next actions. The game validates the proposal, simulates each step, and scores the actual outcome. Revise your wording or compare models from the same starting room.

![Tiny Robot's isometric workshop and level 100 goal card](docs/images/workshop.jpg)

*Actual browser preview of level 100. No model is loaded in this capture; live inference runs in the desktop app.*

**[Download for Windows](https://github.com/alx-chuong/tiny-robot/releases/download/v0.1.0-preview.1/Tiny-Robot-0.1.0-Windows-x64-Setup.exe)** · [Install and first play](docs/install.md) · [Release notes and checksums](https://github.com/alx-chuong/tiny-robot/releases/tag/v0.1.0-preview.1)

**Status:** free experimental Windows x64 preview. The unsigned installer includes the app and CPU/Vulkan runtimes; download your chosen model separately inside the app (2.50-5.15 GB). No developer tools or account needed. Clean-machine installation and Linux/macOS support remain unverified.

## What it does

- **100 authored levels:** specificity and clarification grow into delivery rotations, pressure plates, finite chargers, heavy cubes, keyed sockets, memory gates, transfers, and directional tiles.
- **Real local inference:** Tauri supervises a bundled llama.cpp runtime. The app offers Gemma 4 E4B and a Qwen3 4B comparison candidate, with explicit, verified model downloads.
- **Visible consequences:** partial progress and energy carry between turns. Feedback reports what happened, including model mistakes and missed constraints.
- **Replay and comparison:** saved turns replay without inference. Compare wording or installed models from a recorded starting room, with separate A/B progress.
- **Local data:** prompts, saves, and inference stay on the machine. No accounts, telemetry, or cloud fallback.

## Engineering highlights

The project combines React, strict TypeScript, PixiJS, Tauri/Rust, and llama.cpp. The workshop artwork is drawn in code.

| Decision | Why it matters |
| --- | --- |
| One allowlisted observation builder | The model receives public room state and player instructions; objectives, evaluators, and solution witnesses stay outside its input. |
| Model proposals, deterministic execution | A schema-valid reply can still be wrong. The simulator owns movement, energy, equipment effects, and committed state. |
| Renderer separate from game rules | Animation cannot change outcomes; the same committed events support recorded replay. |
| Narrow native commands | Catalog IDs and named save records cross the native boundary, rather than model-supplied paths, URLs, or shell commands. |
| Separate evaluation modes | Scripted fixtures, coached model execution, and goal-only planning are measured and labeled separately. |

See [architecture](docs/architecture.md) for the execution flow and trust boundaries.

See the [native demonstration](docs/demonstration.md) for a real local-model turn and a saved comparison, with the exact instructions and observed results.

## Try the browser preview

Use Node **24.14.1** and npm **11** (recorded version **11.11.0**).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Browse the levels and inspect their rooms, goals, clues, and equipment rules. **The browser preview does not run a model or accept live gameplay instructions.**

For native play, see the [desktop setup and development guide](docs/development.md). It requires Rust, platform build tools, pinned runtime artifacts, and a separately downloaded model. Gemma 4 E4B is approximately **5.15 GB**; Qwen3 4B is approximately **2.50 GB**. Downloads are never part of the browser preview.

## Evidence and limitations

The automated suite covers simulation, model input/output boundaries, attempt lifecycle, saves, comparison, renderer transitions, and React effects. TypeScript, documentation links, deterministic fixtures, and the production browser build pass.

In the recorded Windows Vulkan puzzle experiment, each model completed **70/70 explicitly staged puzzle cases** and **2/2 regression cases**. Each scored **0/14 on separate goal-only challenges**. This demonstrates execution of detailed player plans; autonomous puzzle planning remains unreliable. It is one-repeat development evidence, not model qualification or proof of learning effectiveness.

Read [verification](docs/verification.md) for methods, preserved failures, native evidence, and untested configurations. Accessibility, intended-user difficulty, network-disabled operation, clean-machine installation, and broader hardware/platform coverage remain incomplete.

## Explore

- [Install the Windows preview](docs/install.md)
- [Gameplay and level progression](docs/gameplay.md)
- [Real native demonstration](docs/demonstration.md)
- [Puzzle campaign and complete level 31–100 index](docs/puzzles.md)
- [Architecture and contracts](docs/architecture.md)
- [Development, native setup, and inference experiments](docs/development.md)
- [Verification and known limitations](docs/verification.md)
- [Screenshot provenance](docs/images/README.md)

## Rights

Copyright © 2026 alx-chuong. **All rights reserved.** You may install and run official releases for your own use. Source is available for inspection, with no open-source reuse license granted. See [LICENSE](LICENSE).

Dependencies, llama.cpp, and separately downloaded models retain their own terms. Runtime/model notices are in [THIRD-PARTY-NOTICES.txt](src-tauri/notices/THIRD-PARTY-NOTICES.txt).
