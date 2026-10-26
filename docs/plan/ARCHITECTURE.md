# Architecture and Contracts

## Smallest complete system

One desktop application, one local inference process, local files. Use a single frontend package and a small native host. Boundaries are modules, not services or separate repositories.

```mermaid
flowchart TD
  UI["Controls and lesson view"] --> RUN["Attempt controller"]
  RUN --> CTX["Allowlisted model context"]
  CTX --> HOST["Native runtime adapter"]
  HOST --> LLM["Local model process"]
  LLM --> CHECK["Response validation"]
  CHECK -->|"Plan"| SIM["Deterministic simulation"]
  CHECK -->|"Question or inability"| UI
  SIM --> VIEW["Room renderer and replay"]
  SIM --> EVAL["Private objective evaluator"]
  EVAL --> UI
  RUN --> SAVE["Local attempt records"]
```

Implemented P3 stack: TypeScript domain code, React for semantic controls, PixiJS for the isometric scene, Vite for frontend development/build, Tauri for the desktop shell, a narrow Rust host and bundled llama.cpp. Exact versions are pinned in the manifests and lockfiles. See root README.md and docs/verification.md for Windows evidence and platform gaps; library capabilities do not establish product compatibility.

React updates at interaction/action boundaries, not every animation frame. Pixi owns its animation loop and scene graph. Domain rules use no renderer or native imports, allowing headless evaluation. Rust owns downloads, file writes and process lifecycle; it does not duplicate the TypeScript world simulator.

Keep the shared core portable across Windows, Linux and macOS. Use platform-aware application directories and filesystem/process APIs; do not embed Windows paths or shell commands in shared modules. Resolve the correct sidecar and libraries by OS/architecture/backend. Verify file replacement, exclusive instance ownership, shutdown, permissions, keyboard conventions and native webview rendering on each target through the platform matrix in [Models](MODELS.md).

## Modules

| Module | Responsibility | Keep out |
| --- | --- | --- |
| `domain/` | World state, action legality, pathfinding, energy, events and evaluator | UI, inference, filesystem |
| `lessons/` | Three versioned scenarios, observation builder and feedback templates | Provider logic and hidden answer injection |
| `application/` | Attempt state machine, bounded conversation, cancellation, replay selection | Rendering coordinates |
| `inference/` | Request schema, prompt version, response parser and host adapter | World mutation or arbitrary tools |
| `rendering/` | Projection, sprites, depth, motion and highlights | Success determination |
| `ui/` | Setup, play, compare, settings and accessible state summaries | Direct shell/process/network access |
| `storage/` | Validated local records and migrations through native commands | Cloud sync |
| Native host | Catalog-bound download, digest check, runtime start/stop, inference transport, scoped storage | Generic command executor or arbitrary URLs |

Do not introduce an ECS, event bus framework, planner service, agent SDK, vector store or plugin registry. A pure reducer, BFS on 36 cells and typed functions are sufficient.

## World and action contract

The world stores scenario version, revision, grid, blocked cells, objects with stable IDs and positions, zones, robot position/facing/held object, energy and completed events. Serialize canonical state deterministically for equality/hashing. Keep animation progress outside authoritative world state.

Initial action vocabulary:

| Action | Parameters | Rule |
| --- | --- | --- |
| `move_to` | `targetId`, `avoidZoneIds` | Walk to the closest reachable cardinal approach cell of that target, obeying supplied avoidance zones |
| `pick_up` | `objectId` | Object exists, is a cube, adjacent, and hands are empty |
| `place` | `destinationId` | Named dock exists, adjacent and empty, and robot holds a cube |

A stable BFS expands neighbors in a fixed documented order. Choose shortest legal approach with a stable coordinate tie-break. Expand `move_to` into movement events; each costs energy. A requested avoidance zone applies to that movement only; the model must supply it on every relevant movement. Unknown zone IDs are errors. No automatic addition of lesson-specific constraints and no silent fallback through forbidden cells when a constrained route is unreachable.

`pick_up` and `place` cost one energy unit. A movement with insufficient remaining energy stops before the next unaffordable step; preserve the executed prefix. The model gets these rules and the energy state. Renderer easing never affects simulation cost or legality.

## Model response

The implemented reply union below is validated by src/inference/contract.ts; decoding uses its compact grammar:

```ts
type Reply =
  | { kind: "plan"; interpretation: string; actions: Action[] }
  | { kind: "clarify"; question: string; optionIds: string[] }
  | { kind: "cannot_complete"; reason: string };

type Action =
  | { kind: "move_to"; targetId: string; avoidZoneIds: string[] }
  | { kind: "pick_up"; objectId: string }
  | { kind: "place"; destinationId: string };
```

Proposed limits: 1-12 actions; interpretation/question/reason at most 240 characters; at most 4 clarification option IDs; instruction at most 1,000 characters; at most 3 question-answer rounds; request budget 4,096 tokens including up to 768 output tokens, verified using the pinned runtime tokenizer. Exact schema and limits are frozen after the model proof. A response can ask a question or propose a plan, never both. Reject unknown keys, wrong types, unknown IDs and truncated/oversized output.

`optionIds` may be empty for a free-text question. If present they must match visible entities/zones and are rendered using application-owned labels. The app must not invent correct-answer chips from the private goal. A chip reply becomes ordinary visible text included in the transcript, not a direct simulator command.

## Request construction

Each request includes protocol/schema version, generic behavior rules, allowed action definitions, permitted world snapshot and revision, the original instruction and explicit clarification transcript. Include stable object labels/positions and neutral zone descriptions. Exclude private objective, expected answers, test result labels, prior unrelated attempts and UI-only hints.

Ask for a short interpretation and actions, a clarification for missing information, or inability for unavailable actions. Do not request chain-of-thought. Model-specific chat formatting and generation settings are adapter configuration, recorded with the attempt. Avoid silent truncation: if context exceeds the bound, explain that the attempt needs a shorter instruction or reset. Runtime context caches must not leak old conversations across attempts.

Capture a host-issued request ID plus attempt ID, model session ID and world revision outside model-authored JSON. A response is eligible only while all four still match. Do not trust a model to stamp its own concurrency identity correctly.

## Validation and execution

1. Validate transport outcome, byte/token limits and complete JSON against the reply schema. Malformed output changes no world state. No silent model repair or retries in v1.
2. For a question/inability, validate text and option IDs and render as plain text. No actions execute.
3. For a plan, preserve the entire proposal. Reject structurally unknown actions/parameters before executing any part.
4. At each action boundary, check current world revision, IDs and current-state preconditions. Generate legal movement events and apply each validated microstep through the reducer.
5. Stop at the first impossible action, energy exhaustion or cancellation. Keep actual prior changes. Mark remaining actions skipped; never auto-correct an invalid target or replace the plan with an ideal answer.
6. Evaluate the private objective over final state plus execution events. Summarize actual result separately from the model interpretation.

This deliberately permits a well-formed but semantically mistaken plan to partially execute. That is a teachable outcome, not a validation bypass. Unsafe capabilities do not exist: the model can only submit the three game actions and text. It cannot call native commands, access files, browse or run code.

## Attempt lifecycle

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Generating: Run
  Generating --> Clarifying: Valid question
  Clarifying --> Generating: Reply
  Generating --> Executing: Valid plan
  Generating --> Finished: Inability or invalid output
  Executing --> Finished: Complete or blocked
  Generating --> Stopped: Stop or timeout
  Clarifying --> Stopped: Stop
  Executing --> Stopped: Stop at microstep boundary
  Stopped --> Ready: Next turn from current room
  Finished --> Ready: Next turn from current room
  Ready --> Ready: Reset to starting snapshot
```

A lesson session is a sequence of turns; each Run starts one. Each turn's request describes the current world, so the robot continues from wherever the previous turn left it, and the conversation (clarification transcript) starts fresh each turn. Reset restores the starting snapshot and the turn count; switching to a different model does the same, so a score always belongs to one model. Reset, changing lessons, model switching and closing invalidate the active request before aborting it. Late responses are ignored. Stop during inference discards uncommitted output; Stop during execution retains completed microsteps, which then carry into the next turn. After three clarification rounds, stop with a visible limit and offer revision/reset; do not auto-answer or start an unbounded loop. The private evaluator runs over the session's full event history after every turn. Replays run in a separate read-only state and cannot overwrite live lesson progress.

Proposed inference timeout: 60 seconds, with elapsed-time status and immediate Stop available. If abort does not actually stop generation within a short verified grace period, kill/restart the owned sidecar. Do not start another generation while the old one still consumes resources. Treat a restart as loading, not ready.

## Persistence and replay

The native host enforces one app instance per OS user and application data directory using an OS-backed exclusive ownership lock acquired before writes, downloads or runtime startup. A second launch focuses the existing window and exits without touching shared state or starting another model. Failure to acquire or verify ownership leaves those operations disabled. Atomic file replacement alone does not prevent competing writers.

Serialize writes inside the owning host. Retain ownership until pending writes/transfers and the owned sidecar are stopped. After a crash, acquire ownership and reconcile only verifiably app-owned partial files and orphan processes before allowing new work; uncertain ownership blocks recovery rather than killing an unrelated process. A leftover filename alone is not proof that a lock is held or safe to remove. Verify simultaneous launch, crash/relaunch and close-during-write behavior in the packaged app.

Use versioned local JSON records with atomic temp-file replacement and a last-known-good backup. Store preferences/progress separately from model files and attempt records. Keep the latest 20 attempts by default; pinned comparison attempts are exempt within a separate explicit storage limit. Offer deletion and manual export. No telemetry or automatic support upload.

P3 validates saved turn, score and world fields before rendering or replay. Malformed entries are skipped with a visible notice; valid entries remain usable. Reloading the same catalog model after runtime failure replaces only its transport session ID and retains room progress, turn count and the scored lesson identity. A deliberate switch to a different model remains a separate reset operation.

The private P5 implementation retains readable version 1/2 turns and adds version
3 generation settings and supplied-exchange counts. The native named stores are
`sessions`, `progress`, `settings` and `comparisons`. Recent history keeps 20 turns;
up to five complete comparison pairs persist independently, within the store's
4 MiB limit. Comparisons have separate attempt state and never update live best
scores. Frontend write queues preserve snapshot/mutation order; the native host
serializes atomic writes. Manual export remains planned product work.

A session records its starting snapshot, the model and multiplier, its ordered turns, the objective result and the score. Each turn (attempt) records IDs, timestamps, the world it started from, scenario/evaluator/schema/prompt versions, model identity and artifact digest, runtime/configuration identity, original instruction, optional player prediction, clarification transcript, normalized output, validation findings, ordered executed events, result and measured timings. Token counts are optional diagnostics, not a required player metric. Do not persist hidden reasoning or unbounded raw runtime logs.

Replaying stored validated events requires no inference. For the current event version, validate the trace and apply it to the saved snapshot. If an old version is unsupported, retain its readable text summary and explain that replay is unavailable. Never reinterpret old events through new rules without a migration. Crash recovery restores saved completed records and opens the lesson at its start; it does not resume half a plan.

Prompt comparison fixes model/configuration, the turn's starting room and context, and highlights instruction differences. Model comparison fixes room, instruction, transcript and generic rules; unavoidable model-specific formatting/settings are displayed in details. Report one run as one observation. Seeds and temperature do not guarantee cross-device deterministic model output.

## Failure taxonomy

| Failure | User outcome | State guarantee |
| --- | --- | --- |
| Invalid response | "The model returned an unusable plan. Retry or switch model." | No actions from malformed response |
| Illegal action | Show action, reason and executed prefix | Stop remaining queue |
| Timeout/canceled | Show elapsed time or stopped state | Late result cannot apply |
| Runtime crash/out of memory | Keep room and saved attempts; offer Light or reload | No silent cloud fallback |
| Download/hash/storage failure | Explain stage and recovery | Incomplete/unverified model cannot load |
| Missing/old/corrupt save | Recover backup or start clean with notice | Do not silently overwrite corrupt record |
| Rendering failure | Show recover/restart and text state | Canvas cannot invent or change outcome |

Freeze the contracts at the end of feasibility. Add abstractions only when a second concrete requirement needs them.
