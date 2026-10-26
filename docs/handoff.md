# Tiny Robot handoff

Updated October 26, 2026. Start with AGENTS.md, [README](../README.md), the
[canonical plan](plan/README.md) and [executed evidence](verification.md).
Check branch, HEAD and the complete Git status before further edits.

## Current checkpoint

- P3 accepted. P4 lessons and the private Windows P5 implementation are built;
  Alex's P4 acceptance and P5 review remain open. P1 remains open.
- P5 includes catalog management, guarded switching/cancellation, remembered model
  choice, model removal, version 3 turn settings and five independent saved A/B
  pairs. Comparisons preserve live progress/scores; old turns still replay.
- E4B is default. Qwen3 4B is a comparison candidate: explicit tasks worked, but it
  guessed on ambiguity, mishandled unavailable docks and missed one multi-turn
  continuation. It is not a release-qualified second model or Light option.
  Both multipliers remain provisional 1.0.

## Build and evidence

The implementation checkpoint passed `npm run check` (131 tests), `npm run build`,
`npm run fixture`, `npm run test:native` (8 tests) and `npm run build:desktop`.
Real CPU/Vulkan development runs, browser/keyboard checks and native model/prompt
comparisons are recorded in [verification](verification.md#p5-choice-and-comparison-october-26).
Native automatic replay reached 7/7 with no model loaded or model server running.
These are development checks, not frozen qualification or network-disabled play.

On this machine, the normal-identity loose executable is
`src-tauri/target/release/tiny-robot.exe` (10,886,144 bytes; SHA-256
`464824a425a4745c1c07afd61fb2be37d23fdd0a1e1b8eb507069fb6a4916ae1`).
The existing NSIS installer is an older P4 artifact. Build and verify a new package
before treating an installer as P5. Ignored `output/p5-native/` holds local
fingerprints, screenshots and save evidence; it is not supplied by a fresh clone.
Normal app saves were untouched. Isolated test links and the normal executable
were restored; test windows, model servers and the P5 Vite server were closed.

## Next steps

1. **Prepare the private Windows review package.** Use `npm run package:windows`;
   record its identity and verify install, model management, switching, comparison,
   replay, restart and data retention in an isolated installation/profile. Keep
   ordinary saves intact. Present the exact candidate for Alex's P4/P5 review;
   record approval only when Alex gives it.
2. **Resolve qualification scope before frozen runs.** Follow
   [Models](plan/MODELS.md), [Verification](plan/VERIFICATION.md) and
   [Decisions](plan/DECISIONS.md): default versus harder-model gates, Light/CPU
   support, performance thresholds and multiplier policy remain decisions.
   Declare an independent frozen suite before evaluation; keep tuning on the
   development sets. Do not promote Qwen or calibrate multipliers from its small
   development sample.
3. **Plan P6 against the remaining evidence.** Include accessibility/contrast,
   beginner observations, network-disabled lessons/switching, native CPU fallback
   and the platform matrix. Linux desktop VM and macOS access remain unarranged;
   a Windows pass or VM cannot establish other physical-device performance.
   P7 packaging/release follows the qualifying evidence and release decisions.

## Preserve when continuing

- World-to-model data goes only through `src/lessons/observation.ts`; private goals
  and cards stay outside requests. Prompt changes require a PROMPT_VERSION bump.
- Keep the final animation/save boundary and stale-ticket rejection. Different
  models reset live sessions; same-model recovery preserves them. Native operation
  IDs must continue to target cancellation without affecting newer work.
- Exact comparison needs matching starting context and recorded configuration;
  supplied exchanges do not prove the second model asked those questions.
- Play/resume must explicitly advance an already settled frame: the renderer
  will not send a second settle callback for an unchanged world. Preserve the
  regression in `tests/records.test.ts`.
- No new downloads, network-control changes, paid/hosted CI, public release or
  remote Git writes follow from this handoff. Follow the next user request and
  existing project boundaries; the current commit authorization is local only.
