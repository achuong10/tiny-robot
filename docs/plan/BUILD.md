# Build Sequence

October 29 first expansion: the selected scope became six lessons. Levels 4–6 add
context, coordinated deliveries and combined requirements on the existing room
and simulator; see [Lessons](LESSONS.md). The P0–P5 sequence below records the
original three-lesson stages. New lesson implementation and development checks
do not extend earlier acceptance, model qualification or offline coverage.

Alex then requested levels 7–20. The current implementation scope is twenty
lessons, with matching private evaluators, saved/replayed/comparison turns and
rendered layouts. The larger selector, third cube and internal dividers use the
existing UI and simulator. Added checks do not close earlier release gates.

The next requested expansion brings scope to thirty levels (21–30 add physical
equipment). Verify simulator transitions, stopped/uncommitted effects, public
observations, changed prompt version, old replay compatibility, saved charge
evidence, renderer state updates and actual model replies. The native command
surface and three model actions remain unchanged.

The seventy-level puzzle request brings scope to one hundred. It adds fixed
chapter data, five further mechanics, 6–8-cell boards, four-cube tasks and fading
optional clues. Verify every authored witness, private input boundaries, atomic
failure/cancellation, persisted metadata, animation and actual local inference.
Goal-only results stay separate from coached feasibility. No generator or solver
runs during play; source authoring is a developer-only command.

> Current status, October 26: P0 native checks passed, P2 visual proof accepted, and Alex fully accepted the private Windows P3 lesson 1 build. P4 lessons and the P5 choice/comparison implementation are built privately on Windows and await review. P1 and release model qualification remain open; Qwen3 is a labeled comparison candidate. Network-disabled testing remains deferred/unverified and no additional beginner session is claimed; these evidence limits carry forward into qualification. Root README.md and docs/verification.md own actual results and artifact identity. Public release and cross-platform qualification remain separate.


## Delivery strategy

Prove the two expensive uncertainties before constructing the whole app: local model behavior on real hardware and the selected visual style in motion. Then finish one complete lesson from install to retry. Add the other lessons as data, then complete comparison and release quality.

The private Windows implementation includes P4's three lessons and P5's model management/comparison. P4/P5 review, P1 model gaps and the qualification/release gates remain open below. Alex removed fixed project time and resource-budget caps on October 23. Progress is governed by working results and quality, not elapsed-hour cutoffs. The rough estimates below came from the earlier single-OS plan and exclude complete cross-platform qualification; revise them from actual work rather than treating them as a delivery promise or a stop condition.

## Packages

| Package | Depends on | Smallest useful deliverable | Exit evidence | Rough effort |
| --- | --- | --- | --- | --- |
| P0: Scaffold and fixtures | Alex's repo creation/migration and Windows hardware inventory | Portable native scaffold, lockfiles/toolchain, developer commands, first world fixture | Clean checkout can run local checks; platform test matrix recorded; no website dependency | 2-4 hours |
| P1: Local inference proof | P0 | Light and Balanced candidate smoke evaluation through the final-style structured request contract | Clear instruction and answered continuation on both tiers; useful clarification on the default tier, measured on harder tiers where it sets the multiplier (proposed, October 24); invalid-output handling, cancellation and restart | 4-8 hours |
| P2: Visual/simulation proof | P0 | One styled room and one animated legal delivery from fixture actions | Direction A comparison, depth/pickup/carry/stop and headless rule checks | 6-12 hours |
| P3: Complete first lesson | P1, P2 | One-model download/verify/load plus L1 input, clarification, result, turns from the current room, reset, score and local save | First complete installed local loop, offline replay/reload and early beginner observation | 8-14 hours |
| P4: Remaining lessons | P3 | L2/L3 configurations, route constraint history and uncertainty feedback | Each scenario solvable; no answer leakage or manufactured failure | 12-20 hours; see [P4 plan](P4.md) |
| P5: Choice and comparison | P3; integrate with P4 | Qualified second model, safe switching, prompt/model comparisons, model removal | Matched snapshots/context; failed switch/late output cannot mutate world | 18-30 hours; see [P5 plan](P5.md) |
| P6: Polish and qualification | P4, P5 | Finished assets, accessibility work, frozen real-model evaluation and cross-platform verification | Platform/hardware/model matrix and new-user observations; unsupported configurations explicit | Re-estimate for cross-platform scope |
| P7: Package and handoff | P6 | Windows/Linux/macOS packages, bundled notices/help and reviewed showcase evidence | Each release target passes install, offline lessons and uninstall/data checks; approval record | Re-estimate for cross-platform scope |

The earlier **40-76 engineering hours** was a single-OS estimate, not a cap or a current cross-platform total. Cross-platform delivery must include separate build, packaging, lifecycle, rendering and model checks. Record revised estimates as evidence becomes available; do not cut selected platforms or stop unfinished work merely to fit the old estimate or the studio's earlier showcase-time hypothesis.

P1 and P2 are independent work packages after P0, but parallel staffing or multi-agent orchestration is not required. One implementer can do them sequentially. No website implementation work is part of this sequence.

The [P4 implementation plan](P4.md) expands the lesson contracts into session-wide
evaluation, save compatibility, lesson selection, rendering and verification work.
It was implemented on October 26 and awaits review. Its estimate replaces
the earlier 4-8-hour content estimate after inspecting the P3 integration gaps.

The [P6 plan](P6.md) records the selected qualification policy and remaining
Windows/accessibility/offline/platform evidence. The [P7 plan](P7.md) defines
package and handoff gates; private review packaging does not close release work.

## Evidence checkpoints

The first feasibility checkpoint follows P0-P2. There is no 16-hour cutoff and no prerequisite to approve engineering, agent/tool or founder-review budget caps. Track effort and unresolved work for visibility. Continue until the evidence is usable or a concrete technical/access blocker needs resolution; do not manufacture a pass to meet a time estimate.

P1 uses a small declared development set for both candidates: a clear delivery, resolvable ambiguity followed by the user's answer, and an impossible request. Start on Alex's Windows machine, testing Light with CPU inference and Balanced where its measured resources permit; run sequentially and record the actual configuration. Do not assume a second physical machine exists or claim that a resource-constrained VM proves low-end physical performance. Extend functional checks to a Linux desktop VM and macOS when access is arranged, retaining untested hardware as a visible gap. Record outputs, completion, response time and memory; include a basic unload/load check. Test invalid-output handling with a labeled fixture if real output is valid. This is an early viability check, not release qualification or a reason to expose the frozen evaluation set during tuning. P5's private model chooser and switching flow are now implemented; their presence does not close P1 or release qualification.

At that checkpoint review both candidates' actual model output/latency, asset consistency, one animated delivery, platform test access, unresolved packaging risk and revised remaining effort. If a tier or platform is untested or unusable, retain the gap and identify the next experiment or access needed. Windows progress can continue while another test environment is being arranged; its results do not qualify the missing platform. A functional gray-box scene does not pass the visual proof; a pretty canned scene does not pass inference.

Review again after P3 with at least one beginner observation following [Verification](VERIFICATION.md). If the complete first lesson is hard to install or understand, fix that before copying the problem into all lessons. If no participant is available, record that gap for an explicit continuation decision rather than marking usability verified. Review release scope after P6 with actual qualification results; Larger is optional and can be cut without losing the core promise.

## How to implement each part minimally

1. **Repo:** One frontend package plus native shell. No monorepo tooling, shared packages or custom build framework.
2. **World:** A plain immutable state object, reducer and 36-cell BFS. One authored room. No physics or ECS.
3. **Model:** One request per planning turn, schema response, no tool loop, no secondary evaluator model, no hidden repair retries.
4. **Game view:** Fixed projection, a few sprite layers, four robot directions and simple tweens. Add frames only where the motion proof requires them.
5. **UI:** Setup, play, compare and settings surfaces sharing ordinary components. One modal/drawer system, not separate workflows for every lesson.
6. **Lessons:** Three data records and small deterministic predicates over state/events. Reuse the same rules and prompts.
7. **Feedback:** Authored result text and one next suggestion from observed facts. Do not build an adaptive tutoring engine.
8. **Replay:** Save event lists and snapshots; one viewport toggles A/B. Do not render two live model sessions.
9. **Persistence:** Atomic versioned JSON and one backup. No database server or account system.
10. **Installation:** Bundle the native runtime, download catalog weights on consent. Start with restartable downloads and manual app updates.
11. **Tests:** Headless domain fixtures, boundary/state-machine integration cases, targeted UI checks, real-model CLI evaluation and manual installer validation.
12. **Evidence:** One representative walkthrough and concise verified technical notes; no separate content-production pipeline.

## First implementer task: P0

Inputs: Alex's created repository with this migrated plan, recorded Windows OS/CPU/memory/graphics configuration, selected package manager and the cross-platform test-access plan. Linux VM details and macOS access may remain pending with explicit status; no fixed proof cap is required.

Use the standalone repo Alex creates and populates as described in [Repository](REPOSITORY.md). Add TypeScript strict mode, the portable native scaffold, one world fixture, a deterministic action-runner entry point and minimal test commands. The native shell may display a simple placeholder until P2; it must not claim final visual acceptance. Keep model artifacts and native build output ignored. Commit only a working scaffold and pinned dependencies.

Done means a new checkout can install developer dependencies, run typecheck/domain tests and launch the window; no runtime/model download happens without an explicit developer command. Record exact versions and platform prerequisites. P0 should not implement all three lessons, model catalog management, an update server or website integration.

## Stop or simplify

| Signal | Response |
| --- | --- |
| Candidate routinely fails the bounded schema/clear tasks | Simplify schema/context, retest once with a declared change; then evaluate a different candidate |
| No viable CPU Light path | Revisit support target explicitly; do not hide failure with a cloud call |
| 2D art cannot match direction A | Compare a bounded fixed-camera 3D proof; preserve domain contracts |
| Installer/runtime integration is difficult | Diagnose platform-specific failures and revise the implementation; retain prototype status until delivery checks pass |
| Learners cannot explain observed outcomes | Fix feedback/task design before adding lessons |
| Second model cannot qualify | Keep prototype status; switching is not complete |
| Platform test environment is unavailable | Continue independent work, arrange access and keep that target explicitly untested |

Defer optional Larger, audio, extra decoration, simultaneous replay and additional lesson variants when they distract from finishing the core experience. Windows, Linux and macOS are selected targets, not optional cuts. Preserve real inference, all three initial lessons, Light/Balanced intent, clear feedback, offline play, model comparison and the chosen look when claiming the planned v1.

