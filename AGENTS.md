# Tiny Robot agent guide

Read README.md for current implementation and docs/plan/README.md for product direction.
This repository owns Tiny Robot. The migrated plan is canonical here; the website owns eventual public presentation.

## Change locations
- src/domain/world.ts: pure simulation and routing. Update tests/world.test.ts for rule changes.
- src/lessons/first-room.ts: the one P0 scenario, private objective and scripted action fixture.
- src/ui/: React controls and illustrative SVG room. Final PixiJS/art work belongs to P2.
- src-tauri/: portable native shell, configuration and capabilities.
- scripts/: fixture execution and portable-document checks.
- docs/plan/: product contracts; docs/verification.md: actual checks and platform coverage.

## Verification
From the repository root, run npm run check and npm run build.
For native changes run npm run build:desktop with Rust and the target OS prerequisites.
Use npm run fixture for a deterministic trace. Inspect rendered UI and keyboard behavior for UI changes.
A browser build does not prove native packaging; a fixture does not prove model capability.
Keep package-lock.json and src-tauri/Cargo.lock consistent with dependency changes.

## Boundaries
- Preserve the selected local/offline purpose, three-lesson scope and cross-platform targets.
- No fixed project-effort caps; retain functional safety bounds and truthful evidence.
- Model output proposes actions; the deterministic simulator owns world mutation.
- Never inject private lesson goals into model inputs or present scripts as real inference.
- Keep native commands narrow; no arbitrary shell, URL or filesystem access from model text.
- P0 has no model runtime, downloads or save writes. Do not claim these safeguards are implemented before their owning stages.
- No unrequested model downloads, telemetry, cloud fallback or public release.
- No GitHub Actions workflows consuming minutes without Alex's approval.
- Keep generated outputs, models, local tools and personal input out of Git.
- Use original or licensed assets; no employer/client material. Final creative and release approval remain Alex's.
- Do not commit or push unless requested.

