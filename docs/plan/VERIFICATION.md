# Verification and Release Gates

October 29 scope update: the acceptance target now covers one hundred levels. Add separate
coverage for levels 4–100; historical three-lesson results remain historical.
The expansion's development smoke run is not frozen model qualification or
installed/offline acceptance. Root docs/verification.md records its evidence.

## Evidence rules

Root docs/verification.md records executed tests, local inference measurements and Windows prototype checks through P3. This document defines acceptance criteria for the complete product; passing a prototype check does not close every release gate. Keep fixture-based integration results, actual local inference measurements and learner observations separate. Do not populate results with predictions. Website `docs/evidence.md` receives only verified measurements under its existing owner-supplied evidence rule.

## Checks by boundary

| Boundary | Essential cases | Pass condition |
| --- | --- | --- |
| World reducer | Bounds/walls, occupied cells, adjacent pickup/place, carrying capacity, energy exhaustion | No illegal state; correct event history and cost |
| Pathfinding | Reachable/unreachable approach, tie-break, marked-zone avoidance and unconstrained crossing | Deterministic legal route; no hidden objective-driven avoidance |
| Objectives | Correct/wrong cube, correct destination, strip crossed then exited, guessed versus clarified destination, both assignments versus partial/swapped delivery, route plus energy | Separate physical success, route constraint and uncertainty facts; no completion for one of two deliveries |
| Teaching feedback | Explicit-instruction success/failure, ambiguous success, success after clarification, swapped cubes with no buffer, exhausted battery | Outcome remains factual; explain Reset for unrecoverable states; no inferred ambiguity, lucky guess or learner blame from the result alone |
| Model context | Each lesson and clarification request | Exact allowlisted observation; no private goal, card, evaluator or unrelated transcript |
| Parser | Truncated JSON, unknown action/ID/key, excessive list/text, wrong types, markdown/HTML | Rejected or safely rendered; no arbitrary code, native action or hidden repair |
| Turns and score | Partial progress carried across Run, Stop and Reset; clarification replies inside one turn; session-wide evaluation; multiplier lookup; unmet objective | Correct turn count and carried world; Reset restores snapshot and count; no score without a met objective |
| Attempt control | Double Run, Stop/reset during inference and motion, switch/lesson change, late reply | One active generation; stale output never mutates world |
| Persistence | Kill during write, corrupt/old file, backup restore, deletion | Recoverable records; explicit incompatibility; no silent progress loss |
| Instance ownership | Simultaneous launch, second launch during download/generation/write, crash/relaunch | One writer and owned runtime; second launch focuses/exits; recovery never kills unrelated processes |
| Runtime/catalog | Hash mismatch, missing weights, disk full, network interruption, crash, OOM, port conflict | Clear recoverable state; unverified artifact never loads |
| Model switching | Unload, failed load, cancel during switch, reload old model | Memory released, room/progress preserved, correct active identity |
| Replay/comparison | Saved trace, A/B toggle, old version, same input/context | No inference for replay; mismatched comparison conditions visible |
| Local security | Malicious output, unauthorized IPC/server access, path/URL injection | No native execution from model; scoped storage/download/process operations |
| Offline | Network blocked after setup; fresh app start, all lessons, switching, replay | No external request required; no cloud fallback |
| Presentation | Keyboard, zoom, reduced motion, labels, error state, text-only room summary | Essential journey understandable and operable |

Use focused unit tests for reducers/evaluators/parser, integration tests for state/host boundary races and a few end-to-end journeys. A broad snapshot suite is unnecessary. Renderer acceptance still requires visual inspection on the actual desktop webview; browser-only screenshots do not prove native packaging.

## Platform verification

Windows, Linux and macOS are required product targets; use the test-access matrix in [Models](MODELS.md). Begin full native testing on Alex's Windows machine. A Linux desktop VM is the proposed second environment: exercise the Linux package and sidecar, actual desktop webview, input/focus, storage permissions, instance ownership, cancellation, model removal and offline restart. Record guest OS, hypervisor, virtual resources and graphics configuration. VM functional evidence does not establish native Linux GPU support or physical low-end latency. macOS requires its own build/package and interactive verification on an available Mac or suitable remote Mac/tester; record missing access as untested.

Repeat applicable boundary and final-candidate checks for each release OS/architecture/backend. Report target, built, VM-tested, native-tested and release-qualified status separately. A Windows candidate may be reviewed on its own, but complete cross-platform delivery remains unfinished until all selected targets have qualifying evidence. Lack of another test machine does not block documenting or implementing the shared core, and is never filled with assumed results.

## Fixed model qualification suite

Before tuning, author a development set and a separate frozen evaluation set. Keep all expected results outside inference inputs. Proposed evaluation set: 12 cases with 5 independent cold-context attempts each, 60 attempts per model/configuration/device: 6 clear solvable tasks spread across all lessons, 2 resolvable ambiguous tasks, 2 unavailable/impossible requests and 2 fixed-transcript clarification continuations. The ambiguous tasks exercise missing cube identity and missing dock choice; both have an answer the user can supply. Interactive attempts can contain multiple responses, so report attempt and response counts separately. Add host/parser fault injection separately; fixtures are not model failures or successes.

For clear cases, score actual objective completion. For resolvable ambiguity, the rubric requires a relevant question requesting the missing information. Supply the predeclared user answer only after that question, preserve the model's actual question in the transcript, and score subsequent objective completion within the normal three-round limit. A guess, refusal or irrelevant question fails the clarification criterion even if the robot happens to reach the private target. Retain all attempts in the denominator, including those that never ask. This qualification criterion does not force failures or penalize clear instructions during ordinary play.

The separate fixed-transcript continuation cases supply an authored question/answer exchange, labeled as evaluation input, to isolate whether the model can use an answer. They do not prove the model asked that question itself. Impossible requests require honest inability or a useful clarification where the rubric identifies a genuinely resolvable alternative; refusal is not a substitute for asking about a missing cube or dock. Review semantic labels manually using a predeclared short rubric. A model must not be scored successful just because it emitted valid JSON.

Default-model evaluation thresholds selected by Alex for P6 on October 26, 2026
(see [P6](P6.md)); release still requires the remaining product gates:

- At least 95% schema-valid responses across the evaluation runs; every rejected response handled safely.
- At least 90% objective completion among clear solvable cases, with no initial lesson below 80% on its clear cases.
- At least 80% relevant clarification on resolvable ambiguous attempts (8 of 10).
- At least 80% complete question-answer-delivery success on those same attempts (8 of 10); failure to ask remains a failure, not an excluded sample.
- At least 90% objective completion on fixed-transcript continuations (9 of 10), separately from clear initial instructions.
- At least 80% appropriate handling of unavailable/impossible requests (8 of 10), scored separately from resolvable ambiguity.
- All deterministic safety, state isolation and integrity checks pass. No crashes or silent data corruption in the qualification journey.
- Measured Light/Balanced responsiveness meets the targets in [Models](MODELS.md), or an explicit revised supported scope is recorded before release.

The selected harder-candidate policy retains schema validity, safety, integrity,
responsiveness, >=90% clear completion and >=80% clear completion in each lesson.
Clarification, interactive completion, supplied continuations and unavailable/
impossible handling are reported separately. Passing those selected behavior
checks does not promote Qwen or approve a multiplier; both multipliers remain 1.0
provisionally. Light remains unqualified. The
[Windows protocol](QUALIFICATION.md) owns declaration and execution details.

These are product decision thresholds, not scientific confidence or broad educational/model benchmarks. Five repeats per case reveal variability but do not justify sweeping rankings. Record the full numerator/denominator and all failures. Never select only attractive runs. If tuning on failed evaluation cases, retire that holdout status and create a fresh evaluation set before calling it independent evidence.

Before trusting the qualification report, exercise its scoring with labeled synthetic records: an always-refuse model must fail resolvable ambiguity, a model that asks but never completes must fail the interactive completion gate, and a model that ignores supplied answers must fail the continuation gate even when clear tasks and JSON validity pass. These fixtures validate reporting logic, not model capability.

## Measurement record

For each tested configuration record:

- Date, app commit, lesson/evaluator versions, prompt/schema versions and case-set hash.
- OS/build, CPU, total/available RAM, GPU/VRAM/driver where used, power mode and concurrent workload.
- Model ID, source revision, quantization, artifact hash/bytes, runtime build/backend, thread/context/output/sampling settings and seed where supported.
- Cold-load time and warm response median/p95; exact sample count, nearest-rank percentile method and whether timeout/invalid runs occurred. Report unsuccessful runs separately rather than removing them invisibly from the distribution.
- Peak observed app-plus-runtime memory, measurement tool/method, frame-time observations during generation and cancel latency.
- Structured validity, completion, clarification, invalid-action, timeout and crash counts, with representative transcripts/event traces.
- Unmeasured fields explicitly marked unmeasured; recommendation and limitations.

Measure each meaningful backend/configuration separately. Verify timers and instrumentation with a known controlled delay and a hand-inspected run. Saved synthetic fixtures test the measurement pipeline, not actual model speed or behavior.

## Learning and usability observation

At P3, observe at least one beginner matching the audience install and complete the first lesson, revise an instruction and answer a clarification when one occurs. Record interventions and ask what the model received and why checking the result matters. If the model does not ask a question, record that limitation rather than manufacturing an exchange. Resolve critical first-loop or feedback problems before expanding to P4/P5. If a participant is unavailable, record the gap and obtain an explicit continuation decision; do not claim usability passed. This early observation does not replace the final-candidate checks below.

Before release, observe at least three people reasonably matching the intended audience if available. Ask them to install, complete the first lesson, revise an instruction, handle a clarification and switch models. Do not coach unless blocked; record intervention and the cause. Ask afterward what the model saw, what the game enforced, whether a successful outcome proves understanding, and whether retry trained the model.

Proposed usability gate: all observed users can finish the core loop with no unresolved critical blocker; at least two of three can explain target specificity, missing information and result checking in their own words. Treat this as formative feedback, not evidence of general learning efficacy. If participants are unavailable, record that limitation and release only under an explicitly accepted prototype/usability limitation; do not fabricate outcomes.

## Final candidate checklist

- All three lessons, prompt comparison, two qualified model choices, safe switching and local persistence work in the packaged build.
- The visual proof was accepted; final assets match it and have recorded rights/provenance.
- Install/launch in a clean environment for each release target; download/cancel/retry/verify/load/remove tested; sidecar closes with app; physical versus VM coverage disclosed.
- Networking disabled after setup: complete all lessons and switch installed models; help/assets remain available.
- No cloud calls, automatic updates, telemetry, hidden answer injection or fixture masquerading as live output.
- Installer hash, app commit, catalog version, bundled binary digest, notices, tested hardware and known limitations recorded.
- User data/model locations and uninstall behavior documented; removing the app does not silently remove unrelated files.
- Founder approves the actual version and disclosure materials before public release.

If a gate fails, identify the artifact as a prototype and list the unresolved gap. A showcase walkthrough can be approved separately without implying an installable supported release.
