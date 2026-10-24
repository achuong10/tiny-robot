# Verification record

Scaffold verification, October 23-24, 2026.

## Environment

Windows 11 Home 10.0.26300, x64; AMD Ryzen 7 7800X3D, approximately 63 GiB RAM; NVIDIA RTX 5070 plus integrated AMD graphics. This is a hardware inventory, not an inference benchmark.

Node 24.14.1, npm 11.11.0, Rust 1.99.1, Visual Studio Build Tools 18 with C++ tools. Exact JavaScript and Rust dependency resolutions are checked in as lockfiles.

## Recorded results

- Strict TypeScript check passed.
- Nine domain tests passed: legal delivery, adjacency, retained partial execution on energy exhaustion, invalid zone, blocked route, legal movement, occupied dock, carrying capacity and determinism/missing target.
- Portable plan links and code fences passed.
- Vite production build passed.
- Tauri Windows release executable built successfully.
- Native launch and manual control/keyboard/visual checks: **unverified**. Computer Use app approval timed out before observation. No rendered usability claim is made.
- Linux and macOS build, launch and interaction: **untested**.
- Installer, signing, offline model inference, model tiers, real-model safety and performance: **not implemented or qualified**.

The fixture should finish with cube A at Dock 1, cube B unchanged, empty robot hands, seven transitions and 33 energy. In the UI, Run fixture shows the final state, Step advances one transition, and Reset room restores 40 energy and initial positions. Check these manually, including keyboard focus, before marking P0 launch acceptance complete.

## Platform access plan

Windows is the primary development/test environment. Next arrange a Linux desktop VM for functional/build checks, with GPU inference qualified separately. macOS access remains pending. A VM does not establish low-end physical-device performance.

No hosted CI workflow was introduced. New checkouts use npm ci and a standard Rust installation; the ignored local toolchain is a convenience on this machine only.
