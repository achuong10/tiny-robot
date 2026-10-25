# Tiny Robot agent guide

Read README.md for current implementation and docs/plan/README.md for product direction.
This repository owns Tiny Robot. The migrated plan is canonical here; the website owns eventual public presentation.

## Change locations
- src/domain/world.ts: pure simulation and routing. Update tests/world.test.ts for rule changes.
- src/lessons/first-room.ts: lesson 1 data, private objective, authored turn feedback and the scripted fixture.
- src/lessons/observation.ts: the only path from world state to model-visible data.
- src/inference/: reply parser, reply schema and the compact decoding grammar built from it (contract.ts), request builder and prompt (request.ts). Update tests/inference.test.ts; bump PROMPT_VERSION when prompt text changes.
- src/application/attempt.ts: attempt lifecycle reducer. Update tests/attempt.test.ts. score.ts: score formula (tests/lesson.test.ts).
- src/inference/host.ts: typed wrappers for the native commands; src/storage/records.ts: saved turns, best scores and replay checks (tests/records.test.ts).
- scripts/artifacts.ts: pinned P1 runtime/model artifacts. scripts/smoke-inference.ts and p1-dev-cases.ts: real-model smoke run.
- src/rendering/: motion.ts (projection, microstep detection, poses, timing; pure, tested in tests/rendering.test.ts) and scene.ts (PixiJS scene and all room/robot art, drawn in code). The renderer never decides outcomes.
- src/ui/: React play screen; RoomView.tsx mounts the Pixi scene and passes committed worlds at action boundaries.
- src-tauri/: native host. src/catalog.rs (bundled pinned model catalog), download.rs, runtime.rs (llama-server launch, readiness probe, generation, cancel), store.rs (named JSON records), job.rs (Windows runtime lifetime), lib.rs (commands). tauri.windows.conf.json lists the bundled runtime files.
- scripts/: fixture execution and portable-document checks.
- docs/plan/: product contracts; docs/verification.md: actual checks and platform coverage.

## Verification
From the repository root, run npm run check and npm run build.
For native changes run npm run test:native and npm run build:desktop with Rust and the target OS prerequisites.
Use npm run fixture for a deterministic trace. Inspect rendered UI and keyboard behavior for UI changes.
For inference changes run npm run smoke:inference (needs npm run fetch:artifacts, an explicit 17.3 GB download; pass artifact IDs to fetch fewer).
A browser build does not prove native packaging; a fixture does not prove model capability.
Keep package-lock.json and src-tauri/Cargo.lock consistent with dependency changes.

## Boundaries
- Preserve the selected local/offline purpose, three-lesson scope and cross-platform targets.
- No fixed project-effort caps; retain functional safety bounds and truthful evidence.
- Model output proposes actions; the deterministic simulator owns world mutation.
- Never inject private lesson goals into model inputs or present scripts as real inference.
- Keep native commands narrow; no arbitrary shell, URL or filesystem access from model text.
- The app downloads only catalog models, only on the player's explicit Download, from the pinned URL with redirects limited to Hugging Face hosts, and loads only files whose length and SHA-256 matched. Developer artifacts download only via npm run fetch:artifacts. Model comparison, switching and removal UI are P5 work; do not claim them yet.
- Launch llama-server only with a stripped environment (it reads LLAMA_ARG_* variables, including tool/agent switches), loopback host, per-run key, --no-webui and --offline. Never enable --tools, --agent or MCP options.
- Use streaming requests: on build b11669, aborting a non-streamed request does not stop generation.
- For non-thinking runs pass --reasoning off with --reasoning-budget 0; Gemma 4 otherwise generates hidden thought tokens before constrained JSON.
- No unrequested model downloads, telemetry, cloud fallback or public release.
- No GitHub Actions workflows consuming minutes without Alex's approval.
- Keep generated outputs, models, local tools and personal input out of Git.
- Use original or licensed assets; no employer/client material. Final creative and release approval remain Alex's.
- Do not commit or push unless requested.

