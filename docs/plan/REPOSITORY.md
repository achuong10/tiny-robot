# Repository Creation, Migration and Delivery

> Migration status: repository creation and plan copy are complete. P0 scaffold is present; consult root README.md and docs/verification.md for actual checks and remaining launch acceptance. Future-tense handoff instructions below describe the original plan.


## Current work

The website repository holds planning only in `docs/tiny-robot/`. It must not acquire Tauri/Rust dependencies, model weights, runtime binaries, game code or game build hooks. Keep the package outside Astro routes and public asset globs. This task does not create the future repository; Alex will migrate it later.

The folder is self-contained: Markdown links point within it, including the copied selected art reference. The original website concept asset can remain for existing consumers; the package copy travels with the plan. Do not edit two independent planning copies after migration.

## Create the future repo

Alex will create the repository and migrate the folder after this package is updated and ready. Before handoff, verify internal links, the selected image, current platform/effort decisions and absence of contradictory instructions. Pending exact model artifacts, hardware measurements and test-environment setup are implementation work, not reasons to create the app prematurely in this repository.

When Alex is ready:

1. Alex chooses the final repository name/owner and source visibility. Proposed name: `tiny-robot`; create it private initially. Windows, Linux and macOS are selected targets; Windows is the primary available test host. No project-effort cap is required. Public Lab intent does not automatically authorize public source.
2. Initialize an empty repo with a root README and appropriate source/output ignores. Decide the app code license before making source public; do not silently apply a license to assets/models with different terms.
3. Copy this entire folder into `docs/plan/`, including `assets/direction-a.png`. Use a clean copy, not the website's full history, unrelated business files or `node_modules`.
4. Record the source website commit and migration date in the new README. Verify every plan link and image from the new location. Inspect the transferred files for private material before any later visibility change.
5. Add a short new-repo `AGENTS.md` covering scope, local-only operation, evidence honesty, simulator authority, plan approval, validation commands and no unapproved Actions costs. Do not copy website routing or commerce instructions into the game repo.
6. Commit the planning baseline first. Only then scaffold P0 under an approved implementation task, pin the tested toolchain and commit lockfiles.
7. Once the new repo/path exists and has been verified, replace the website's detailed folder with a concise README pointer naming the actual destination and migration commit. Keep `docs/tiny-robot-brief.md` as a compatibility pointer. Update website links/authority references to the new canonical plan.

No placeholder URL is presented as a created repo. Copying the plan is authorized by the migration task when performed; creation, build and public release have separate scopes.

## Proposed repository layout

| Path | Purpose |
| --- | --- |
| `README.md` | What works, developer setup, known support and links to the plan |
| `AGENTS.md` | Narrow repository instructions and validation |
| `docs/plan/` | This package until actual implementation decisions supersede it |
| `docs/evaluations/` | Reviewed sanitized configuration/result summaries; no invented measurements |
| `docs/release/` | Install/support notes, version evidence and reviewed release decisions |
| `src/domain/` | State, reducer, BFS, objectives and event contracts |
| `src/lessons/` | Three versioned scenario definitions and observation/feedback code |
| `src/application/` | Attempt lifecycle and replay orchestration |
| `src/inference/` | Typed request/response contract and native adapter |
| `src/rendering/` | Isometric scene, sprites and animation |
| `src/ui/` | Accessible React setup/play/compare/settings |
| `src/storage/` | Persistence contracts and local migration logic |
| `src-tauri/` | Native host, capability configuration and package metadata |
| `assets/` | Approved production sprites/fonts and provenance/notice record |
| `catalog/` | Validated manifest of approved runtime/model identities and notices |
| `tests/` | Focused domain, integration and UI fixtures |
| `eval/` | Case definitions, actual-model runner and result schema |
| `scripts/` | Small local build/verify/package commands |
| `output/` | Ignored local evaluation and build artifacts |

Do not pre-create empty architecture packages just to match this table. Create a directory with its first concrete implementation. Ignore weights, download partials, dependency/build caches, local saves and raw personal test input. Do not commit multi-gigabyte models or platform executables to ordinary Git history; fetch pinned build inputs through an explicit verified packaging step.

## Developer workflow

Pin Node/package-manager, Rust and desktop build prerequisites for each target as its build is exercised, starting with Windows in P0. Document installation commands from the pinned tools' current official docs; do not invent a currently working command matrix in a planning-only repo. Follow the platform test/access matrix in [Models](MODELS.md).

Intended local commands: `dev`, `typecheck`, `test`, `test:integration`, `test:e2e`, `eval:local`, `build`, and `package`. They are a planned command contract, not commands that exist today. `eval:local` must require explicitly installed model artifacts and distinguish fixture mode from real inference.

Routine changes run strict typecheck plus affected domain/integration tests. Renderer/UI changes add focused visual/keyboard checks. Prompt/schema/runtime/model changes rerun affected real-model qualification. Installer/native changes require a packaged smoke test and lifecycle check. Do not run every model on every prose edit.

Use one bounded implementation PR at a time. Each PR identifies the package/acceptance target, changed behavior, focused checks and remaining limits. No GitHub Actions workflows that consume minutes without Alex's approval; local checks are sufficient to begin. Commit-signing policy is confirmed when the new repo is created.

## Packaging and release

P3 produces a private Windows package for the first complete loop and begins equivalent package checks as other environments become available; P7 produces the cross-platform distributable candidates. Bundle game assets, help/notices, versioned catalog and the verified runtime executable plus required libraries for each target. Do not bundle model weights by default. Model installation happens on explicit user selection.

Choose appropriate packages for Windows, Linux and macOS and document each platform's installation, storage paths, model removal and uninstall behavior. Test prerequisites such as the required webview in a clean target environment. Verify application, sidecar and bundled-library architecture match. Record signing/notarization requirements and warning behavior before selecting a public channel; never instruct users to bypass platform security protections as the normal setup path. Record Linux VM coverage honestly and retain native performance or macOS access gaps. Build success alone is not install-and-play verification.

Begin with manual versioned releases and visible update instructions. Keep progress migration and backward compatibility in the release checks. No automatic updater, license server, accounts or hosted database is required.

A private release candidate may be distributed for explicit testing. Public binary/source distribution requires a deliberate reviewed release and the actual download permissions/channel to work for its intended audience. Test the final link as an unauthenticated user when the release is meant to be public.

## Website handoff

After a verified artifact exists, prepare one reviewed evidence package: genuine screenshot, short walkthrough, project purpose, Alex's actual contribution, architecture decisions, tested model/hardware configuration, observed failures, local operating limits and implementation lessons.

The website owns the eventual public case study and links. The Tiny Robot repo owns app code, plans, tests, compatibility evidence and releases. Do not duplicate the full technical plan back into the website. Link a live download only when it exists and is approved. A recorded-only prototype must be labeled accordingly.

## Repeatable work worth a later skill

After one manual model-qualification cycle, consider a **Curated Local Model Qualification** skill: pin provenance, execute fixed cases, inspect failures, record hardware/latency and prepare a catalog recommendation. After the first release, consider **Local Showcase Release Verification** for packaging, offline behavior, evidence and founder approval. Check Alex's authoritative Notion Skills Library for an existing match before creating either. No skill is created by this plan.

