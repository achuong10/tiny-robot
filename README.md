# Tiny Robot

A local desktop game about giving a robot clear instructions. This repository contains the complete migrated product plan and a **P0 developer scaffold**, not the finished game.

The working scaffold uses React, strict TypeScript and Tauri. A deterministic simulator drives one scripted delivery, with run, step and reset controls. The SVG room is placeholder artwork. No model runtime, downloads, prompt input, persistence or telemetry is implemented.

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
- src/lessons: authored first room and scripted delivery.
- src/ui: illustrative React interface.
- src-tauri: native shell with no custom commands or privileged capabilities.
- tests: simulation behavior and failure cases.

The simulator currently accepts trusted typed fixtures. Untrusted model-output validation belongs to P1; TypeScript types alone are not that boundary.

## Migration

Copied the complete planning folder, including direction-a.png, from gecko-road-website into docs/plan. The incoming-file hashes and source revision are recorded in docs/plan-source.json, including that the latest planning updates were uncommitted in the source checkout. Those hashes describe the incoming snapshot; migration status notes were then updated here.

This repository is now the canonical home for Tiny Robot. The original website copy was retained. The website remains responsible for eventual public presentation.

## Next

Finish the P0 manual window/control check. Then prove local inference (P1) and the selected visual style in motion (P2). Windows is the primary test platform; arrange a Linux desktop VM and macOS access before making cross-platform support claims. No fixed project effort caps apply. No public release or license has been selected by this scaffold.
