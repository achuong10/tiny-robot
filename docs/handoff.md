# Tiny Robot handoff

October 29 first scope update: Alex selected levels 4–6: Give context, Coordinate
deliveries, Combine requirements. That expansion brought the registry to six lessons. New goals
remain private; the last room combines two assignments, strip avoidance and
24 energy. The original three-lesson acceptance/qualification evidence below
does not qualify the expansion. See docs/plan/LESSONS.md and the latest
verification section for its separate evidence.

Second October 29 expansion: Alex requested fourteen further levels. The
registry now contains twenty; see docs/plan/LESSONS.md for the progression and
energy budgets. The new selector supports keyboard navigation; cube C has a
yellow C symbol, and physical divider cells render as blocks. Model requests
still contain only observe() output and player text. The latest verification
section owns the new build and separate model-development evidence.

Third October 29 expansion: Alex requested ten more levels with new mechanics.
The registry now has thirty. L21–L30 add plate gates, placement-triggered finite
chargers and heavy carrying costs. Equipment uses the same three validated
actions, with additive world/save fields and prompt p6-mechanics-1. Old saves and
pairs replay; exact comparison reruns require a current-prompt turn. Latest
verification records the rebuilt executable and separate equipment checks.

Fourth October 29 expansion: Alex requested seventy varying puzzle levels with
increasing difficulty, less guidance and more mechanics. The registry now has
one hundred levels. docs/plan/PUZZLES.md owns the new chapters/index. New rules
include keyed sockets, conjunction/memory gates, atomic transfers and entry-only
arrows. Boards are 6–8 cells wide; late vaults use four cubes. Clues are optional
and disappear after level 75; feedback is factual. Prompt p6-puzzles-1 and new
world metadata preserve old replay; fresh exact comparisons use the new prompt.
Recent history also observes the unchanged native 4 MiB limit.

Updated October 29, 2026. Read AGENTS.md, README.md, docs/plan/README.md and the
latest section of docs/verification.md. Baseline main:
989c502f8742d2fd1c42035fb71f3bed5e3cb8f0, clean before this uncommitted continuation.
Check current branch, HEAD and all staged/unstaged/untracked work before edits.

## Current checkpoint

- P3 accepted. P4/P5 private implementation awaits Alex's acceptance. The new
  Windows inference candidate is packaged and checked; P6/P7 and release remain open.
- Prompt p5-dev-8 and compact/3 use short action tuples, validated and normalized
  to the existing simulator actions. Old recordings still replay; exact new
  comparisons require the current prompt/decoding. Sampling and simulator rules
  are unchanged. Records reject unnormalized wire actions.
- E4B meets the selected measured Windows CPU/Vulkan gates on the fresh v2 suite.
  CPU median/p95: **4.826 / 6.939 s**; clear **30/30**; relevant clarification and
  interactive completion **10/10** each; supplied continuation **10/10**; inability
  **10/10**. This is one desktop, not wider hardware or release qualification.
- Qwen CPU median/p95: **3.963 / 5.252 s**, but lesson 2 **7/10** fails the required
  8/10 floor. Vulkan lesson 2 is 8/10. Both backends asked no useful questions
  on the new ambiguous cases. Qwen remains a comparison candidate. No promotion;
  both multipliers remain provisional 1.0 and Light remains unqualified.

## Exact private review candidate

Use **Tiny Robot P5 Lab**, identity **com.geckoroad.tinyrobot.p5lab**:

- Installer: output/p5-improvement/candidate/Tiny Robot P5 Lab_0.1.0_x64-setup.exe;
  16,342,479 bytes; SHA-256
  36fa30ef7abc6d66ae79f890817c6018e9c34d49c4e91f98d8b7bea7ff805bb5.
- Installed executable: output/p5-improvement/candidate/installed/tiny-robot.exe;
  10,894,336 bytes; SHA-256
  163626ed9e3409bae6ff92cb8836eba16cb1258d2e472cc8b1810145d2a85f5b.
- Separate Lab saves and hard-linked, verified existing model files. The installer
  skips WebView downloads and assumes installed WebView2. Its nine turns/four
  pairs are synthetic test data. It does not approve normal/fresh-OS installation.
- Frozen declaration: output/p5-improvement/frozen-v2.json; SHA-256
  ec6094a2a4b9475009c8cd210dbbb85b40db27ae002b98accf72d3db845e3cc1.
  It binds working-tree sources, config, cases/rubrics/worlds, repeats, settings
  and artifacts. All 240 attempts/261 replies are retained in the CPU/Vulkan
  reports; no v2 result was used for tuning. Older failed reports remain intact.

Passed: 166 JS tests, TypeScript/plan links, browser build, fixture, 12 native
tests, desktop build and isolated packaging. Installed checks covered all lessons,
two new comparisons, actual E4B restoration, A/B replay, keyboard input, reflow,
Stop and retained saves. Old compact/2 pairs replayed model-free. A transient
startup save lock prevented later overwrites until restart; saved bytes matched.
The download-caption check used a synthetic intercepted transfer with zero bytes.
All test processes closed; the isolated Vulkan runtime and normal build output
were restored. Detailed methods, failures and semantic limits are in verification.md.

## Next actions and boundaries

1. Alex reviews this exact candidate for P4/P5. Acceptance and publication require
   explicit decisions; this work does not supply them.
2. Address Qwen CPU's completion floor through a separate development effort.
   Preserve the failed v2 result. If it informs tuning, retire it for that effort
   and declare a fresh holdout before another qualification claim. Retain the
   selected thresholds and actual model errors; never complete plans with hidden
   simulator assistance. The current holdout is not a universal natural-language pass.
3. Complete representative hardware/Light, intended-user observations, scoped
   network-disabled gameplay/switching, accessibility, Linux/macOS and remaining
   P6/P7 evidence. Prior access gaps remain open; no extra approval is inferred.

Keep world-to-model data solely through observation.ts; private goals/cards stay
outside requests. Prompt changes require a version bump. Preserve stale tickets,
operation-targeted cancellation, final-animation/save boundaries and model identity.
Different-model selection resets live progress; same-model recovery keeps it.
Comparisons never update live scores. Native commands stay narrow and offline;
no unrequested downloads, network-control changes, hosted CI or public release.
No commit or push unless Alex requests it. All continuation changes remain local.
