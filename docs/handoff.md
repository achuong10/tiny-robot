# Tiny Robot handoff

Updated October 26, 2026, after the private Windows review-package continuation.
Read AGENTS.md, README.md, docs/plan/README.md and docs/verification.md.
Check branch, HEAD and full Git status before edits. App/package source base:
main at f3055b1460a41e092f621669768a1eb4d3cafe1f. The commit containing this handoff
records evaluation tools and documentation; production app source is unchanged.

## Current checkpoint

- P3 accepted. P4/P5 private implementation and a new isolated Windows review
  package are built and checked. **Alex's P4/P5 acceptance remains open.**
- Local package/evaluation work is finished. P1/P6/P7 remain incomplete: E4B CPU
  failed frozen inability and median-latency gates; Qwen CPU missed median latency.
  No model promoted; E4B stays default, Qwen stays a comparison candidate, both
  multipliers remain provisional 1.0 and Light remains unqualified.
- Alex selected the default/harder policy in docs/plan/P6.md, then selected
  "Record these blockers; finish local work" for Linux desktop/Mac access, three
  beginner testers and network-disabled testing. These are recorded gaps, not
  passes or accepted release limitations. P6/P7 plans and the frozen protocol now
  live under docs/plan/.

## Exact review candidate and evidence

Use **Tiny Robot Review**, app identity com.geckoroad.tinyrobot.p5review:

- Installer: output/p5-review/Tiny Robot Review_0.1.0_x64-setup.exe;
  16,337,122 bytes; SHA-256
  eaf7fbf8a78db67af2a6e5cf571d33d0aee2a28e138bee8bdb1b781e24adf305.
- Installed app: output/p5-review/installed/tiny-robot.exe;
  10,886,656 bytes; SHA-256
  e73959a5b3543e08bcba743c556b22312ef2f650830c3c09a71d4b0ba2c4d54b.
- It uses separate saves, models, registration and WebView storage. Existing local
  weights were hash-verified and hard-linked; no model download. Its 11 saved
  turns/two pairs are synthetic test history. Ordinary saves/installation stayed
  intact and their hashes/registration were checked after uninstall/reinstall.

Passed: 138 tests, build, scripted fixture, eight native tests and Windows
packaging. Installed checks covered all lessons on Vulkan and CPU, comparisons,
cancelled/stale switching, removal, model-free replay, restart, partial-progress
recovery, Stop and uninstall/reinstall retention. Keyboard/text summaries,
enabled-text contrast, logical reflow and actual scaled native rendering were
inspected. Actual screen-reader, keyboard zoom and high-contrast qualification
remain unverified. Full artifact and measurement details are in
docs/verification.md under "P5 review package and P6 evaluation, October 26".

The independent frozen matrix ran 240 attempts / 276 replies, all parser-valid.
All clear tasks passed; every model/configuration passed 10/10 per lesson.
E4B Vulkan met measured behavior/latency gates. E4B CPU: inability 6/10 versus
8/10 required; median 6.524 s versus <=5 s. Qwen met the selected harder behavior
floor but retained stacking/ambiguity failures; CPU median 5.260 s also missed.
Record all failures and workload limits. No holdout-based tuning occurred.

Ignored output/p5-review/ and output/p6-evaluation/ contain exact manifests,
screenshots, raw responses, semantic review and saves; a fresh clone does not
include them. The normal installer was also built/fingerprinted but not installed
over the ordinary app. The normal-identity loose executable was restored after
testing; the test Vulkan runtime was restored and all test windows/servers closed.

## Next actions

1. Alex reviews the exact isolated candidate for P4/P5; record acceptance only
   when explicitly given. No public release follows from this continuation.
2. Resolve CPU default-model qualification using development cases and an explicit
   engineering/product decision. Preserve failed frozen results. If those cases
   influence tuning, retire this holdout and declare a fresh independent suite;
   do not rerun only attractive cases or silently relax the selected thresholds.
3. Arrange Linux desktop/Mac access and three intended users; select a scoped,
   authorized network-disabled test. Complete screen-reader/high-contrast/native
   zoom, representative hardware and the remaining P6 matrix. Docker's WSL alone
   is not a Linux desktop pass; this desktop is not Light/laptop evidence.
4. P7 follows qualifying evidence: target-native packages, notices/help, data
   retention, rights/license/channel decisions and exact final release approval.

## Preserve

- World-to-model state only through src/lessons/observation.ts; private goals/cards
  stay outside requests. Prompt text changes require a PROMPT_VERSION bump.
- Keep final-animation/save boundaries, stale tickets and operation-targeted
  cancellation. Different-model selection resets live sessions, including cancelled
  switches; same-model recovery keeps progress. Comparisons never update live scores.
- Exact A/B comparisons need matched starting context/configuration. Supplied
  questions do not prove the second model asked them. Old turns still replay.
- Play/resume explicitly advances an already settled frame; preserve the replay
  regression. The renderer will not settle an unchanged world twice.
- No unrequested model downloads, OS network-control changes, hosted CI, public
  release or remote Git writes. Commit only when explicitly requested; keep local
  commits distinct from push/release authorization. Preserve ordinary saves and work.
