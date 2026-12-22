# Tiny Robot agent guide

Read README.md for the overview, docs/architecture.md and docs/gameplay.md for current contracts, docs/development.md for setup, and docs/verification.md for checks and platform coverage.

## Change rules
- src/lessons/observation.ts is the only path from world state to model-visible data.
- For prompt text changes in src/inference/request.ts, bump PROMPT_VERSION.
- Update corresponding tests for simulation rules (tests/world.test.ts), inference (tests/inference.test.ts), attempt lifecycle (tests/attempt.test.ts), lesson evaluators, feedback and scoring (tests/lesson.test.ts), saved records (tests/records.test.ts), and renderer motion (tests/rendering.test.ts).

## Verification
From the repository root, run npm run check and npm run build.
For native changes run npm run test:native and npm run build:desktop with Rust and the target OS prerequisites.
Use npm run fixture for a deterministic trace. Inspect rendered UI and keyboard behavior for UI changes.
For inference changes run npm run smoke:inference (needs npm run fetch:artifacts, an explicit 7.70 GB download; pass artifact IDs to fetch fewer).
A browser build does not prove native packaging; a fixture does not prove model capability.
Keep package-lock.json and src-tauri/Cargo.lock consistent with dependency changes.

## Boundaries
- Preserve the selected local/offline purpose, hundred-level scope and cross-platform targets.
- No fixed project-effort caps; retain functional safety bounds and truthful evidence.
- Model output proposes actions; the deterministic simulator owns world mutation. The renderer never decides outcomes.
- Never inject private lesson goals into model inputs or present scripts as real inference.
- Keep native commands narrow; no arbitrary shell, URL or filesystem access from model text.
- The app downloads only catalog models, only on the player's explicit Download, from the pinned URL with redirects limited to Hugging Face hosts, and loads only files whose length and SHA-256 matched. Developer artifacts download only via npm run fetch:artifacts.
- Launch llama-server only with a stripped environment (it reads LLAMA_ARG_* variables, including tool/agent switches), loopback host, per-run key, --no-webui and --offline. Never enable --tools, --agent or MCP options.
- Use streaming requests: on build b11669, aborting a non-streamed request does not stop generation.
- For non-thinking runs pass --reasoning off with --reasoning-budget 0; Gemma 4 otherwise generates hidden thought tokens before constrained JSON.
- No unrequested model downloads, telemetry, cloud fallback or public release.
- No GitHub Actions workflows consuming minutes without Alex's approval. Alex approved `.github/workflows/tests.yml` on December 22, 2026.
- Keep generated outputs, models, local tools and personal input out of Git. Curated documentation screenshots may live in docs/images/ with capture provenance.
- Use original or licensed assets; no employer/client material. Final creative and release approval remain Alex's.
- Do not commit or push unless requested.

