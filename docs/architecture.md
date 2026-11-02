# Architecture

Tiny Robot has one React/PixiJS frontend, one Tauri/Rust host, one supervised local llama.cpp process, and local JSON records. Dependency versions are pinned in the manifests and lockfiles.

```mermaid
flowchart TD
  UI[Player instructions] --> Attempt[Attempt state machine]
  World[Current room] --> Observe[Allowlisted observation]
  Observe --> Request[Versioned request]
  Attempt --> Request
  Request --> Host[Native inference host]
  Host --> Model[Local llama.cpp process]
  Model --> Parse[Validate structured reply]
  Parse -->|Plan| Sim[Deterministic simulator]
  Parse -->|Question or inability| UI
  Sim --> Render[Animate committed steps]
  Sim --> Eval[Private objective evaluator]
  Render --> Save[Validated local records and replay]
  Eval --> UI
```

## Boundaries

| Location | Responsibility |
| --- | --- |
| `src/domain/` | Immutable world state, stable pathfinding, action legality, energy, and equipment effects |
| `src/lessons/` | 100 versioned levels, private evaluators, factual feedback, and the observation builder |
| `src/application/` | Turn lifecycle, request tickets, stale-reply rejection, cancellation, session facts, and scoring |
| `src/inference/` | Response validation, compact decoding grammar, versioned prompts, and the typed host adapter |
| `src/rendering/` | Isometric projection, original code-drawn art, depth ordering, and committed-step animation |
| `src/storage/` | Versioned records, replay validation, bounded history, and comparison reconstruction |
| `src/ui/` | Model setup, play, comparison, keyboard controls, and text room summaries |
| `src-tauri/src/` | Catalog downloads, integrity checks, process supervision, inference transport, and scoped storage |

## Model input and execution

`src/lessons/observation.ts` is the only world-to-model path. It copies public fields explicitly. The player-facing goal, private task card, reserve thresholds, evaluator, optional clues, and authored solutions are not injected into requests. Here, “private” means withheld from inference; these values are inspectable in the source.

The model receives structured room data, not pixels. Prompting does not train its weights. Each turn starts with the current room and the player's new instruction; clarification exchanges remain within that turn.

Replies have three forms: a plan, a clarification question, or an inability response. The current transport uses `compact/3` action tuples and prompt `p6-puzzles-1`. `parseReply` validates untrusted output before converting it to domain actions. Bounds include twelve actions per plan and bounded text, conversation, and output size.

The only actions are `move_to`, `pick_up`, and `place`. A stable breadth-first search chooses a legal approach route. A model-supplied avoidance list applies to that movement; the simulator does not silently add private goal constraints or repair a bad plan. Walls, occupancy, gates, directional entry, and energy are enforced by the simulator.

## Equipment and partial progress

Movement usually costs one energy per cell; carrying a heavy cube costs two. Pickup and placement cost one each. An unaffordable step never commits. Already executed steps remain visible after a later failure or Stop.

Placement can consume a finite charger, power a plate, latch a memory gate, or transfer a cube to a receiver. Transfer occupancy and key checks happen before any effect commits. A failed placement cannot partially consume charge, spend energy, move a cube, or change a gate.

The renderer displays committed microsteps and acknowledges completion before the turn is saved. It cannot decide success or spend resources. Reset restores the initial room and session facts; a route violation remains recorded across turns until Reset.

## Runtime supervision

The native host accepts catalog IDs and named records, never arbitrary model-provided paths, download URLs, or process arguments. Model downloads require explicit player action and a pinned byte length and SHA-256 match. Redirects are limited to Hugging Face hosts.

llama.cpp runs with a stripped environment, loopback binding, a per-run key, `--no-webui`, and `--offline`. Tools, agent mode, and MCP are disabled. Requests stream so cancellation can stop generation on the pinned runtime build. Non-thinking requests disable reasoning explicitly. Windows job supervision terminates the child process if the app exits.

## Saves and comparison

The native store exposes four records: sessions, progress, settings, and comparisons. Save validation checks shapes, references, bounds, and reproduction of the actual simulator trace before replay. Malformed entries are skipped with a visible notice. Recent history is bounded to twenty turns and the native four-megabyte record limit; up to five complete A/B pairs are saved separately.

The desktop identifier `com.geckoroad.tinyrobot` determines the app-data locations. Keep it stable when updating the independent project; a different identifier uses separate model and save directories.

New turns store model and generation settings. A comparison reconstructs a turn's starting room and supplied context, then runs revised wording or another installed model. Comparison progress is separate and never updates live best scores. Older records replay, but exact new comparisons require compatible current prompt/decoding settings.

Changing models starts a fresh lesson; recovery of the same model preserves progress. There is one active generation and one loaded model at a time. Operation IDs and request tickets prevent stale replies or cancellation from targeting a newer operation.

See [verification](verification.md) for what has actually been exercised; these boundaries alone do not prove release readiness.
