# Decisions and Open Questions

## Established direction

| Decision | Basis | Consequence |
| --- | --- | --- |
| Tiny Robot is the first AI systems Public Lab showcase | Alex, October 22 | Purpose is teaching plus inspectable engineering evidence |
| Soft isometric direction A | Alex-selected concept | Art and motion must meet the reference; rendering stack remains a means |
| Real models run locally | Alex | Initial downloads allowed; installed gameplay offline; no cloud fallback |
| Player selects/downloads/switches curated models | Alex | Model setup and comparison are core product work |
| Mid-range primary, lighter option, optional larger option | Alex | Measure complete app on actual hardware; preserve core lessons across tiers |
| Standalone plan folder in the website repo, moved later | Current request | Keep all required plan files/assets portable; no new repo created now |
| Cross-platform Windows, Linux and macOS desktop delivery | Alex, October 23 | Windows primary testing; investigate Linux desktop VM; arrange macOS access and qualify each target separately |
| No fixed project time or resource-budget caps | Alex, October 23 | Remove the proposed 16-hour gate; estimates inform planning and quality determines completion |
| Alex creates the repository and migrates the ready package | Alex, October 23 | Finish documentation first; agents do not create the repo or start the app in the website checkout |
| Players prompt the robot to a goal over turns, scored by turns and model difficulty | Alex, October 24 | Each Run is one turn. The room keeps the robot's partial progress between turns; Reset restores the start. A met objective scores more for fewer turns, multiplied by the model's multiplier (weaker models multiply more, acting as the difficulty setting); an unmet objective scores nothing. The three lessons stay teaching levels with this score on top |
| Gemma 4 E4B is the first P3 model; replies decode through a compact grammar | Alex, October 24, after the P1 runs in docs/verification.md | The only candidate that asked without thinking; the grammar halved its CPU latency with the prompt unchanged. Light remains open |
| P3 score: max(100, 1000 - 200 x (turns - 1)) x multiplier; best score kept per lesson and model | Alex, October 24 | 1000, 800, 600, 400, 200, then 100 for a met objective; nothing otherwise. E4B's multiplier is 1.0 until qualification sets catalog values |
| P3 Windows build bundles Vulkan and CPU llama.cpp runtimes | Alex, October 24 | Vulkan is tried first; CPU is the fallback when Vulkan fails to load or probe; the active backend is shown |
| P3 ships as an unsigned per-user NSIS installer, privately; one real in-app download of E4B is tested | Alex, October 24 | SmartScreen warning expected; no public release |

The existing brief proposes three initial lessons: specificity, constraints and clarification. This package preserves and details that boundary. Context, defining success and a dedicated limits lesson are later candidates. No paid product or public release is implied.

## Recommended design defaults

| Recommendation | Reason | Revisit when |
| --- | --- | --- |
| One 6 by 6 room, three configurations | Reuses art and rules while providing distinct lessons | Learning evidence shows a necessary missing interaction |
| Fixed-camera 2D sprites | Limits geometry/lighting/animation scope while targeting direction A | Motion proof cannot achieve the selected look |
| Tauri + React/TypeScript + PixiJS | Familiar typed UI/domain plus native process/filesystem control | Native setup or webview/rendering proof fails |
| Bundled pinned llama.cpp sidecar | App can own setup, lifetime and offline behavior | Narrow process/API control or distribution proves impractical |
| Qwen3 1.7B/4B/8B as first candidates | One family reduces initial configuration differences | Actual task/latency/provenance tests fail; candidates are not a release commitment |
| High-level move/pick/place actions | Small outputs and deterministic legal movement | A later lesson specifically needs path planning or other actions |
| One generation/model at a time | Controls memory and cancellation complexity | Real demand justifies concurrent comparison |
| One replay viewport with A/B summaries | Preserves meaningful comparison with less graphics/UI work | User observation establishes a need for simultaneous views |
| JSON files, no server/database | Small local state and easy recovery | Proven data volume/concurrency requires change |
| Linux desktop VM on the available Windows host | Provides a practical additional desktop test environment | Host resources, graphics or guest behavior require another testing method |
| Multiplier per catalog entry, derived from its frozen qualification results and fixed in the bundled catalog | Ties difficulty to measured capability rather than parameter count; stable across sessions | Qualification shows multipliers that misrank models on actual lessons |
| Clarification required for the default catalog entry only; measured, not gated, for harder entries | Weak models are the difficulty setting, but the clarification lesson needs one model that asks | Lesson 3 cannot be taught on the default model |
| Scores stay local: best score per lesson and model, no online board | Matches the no-accounts, no-telemetry, no-leaderboard scope | A future release adds sharing deliberately |

These are recommendations in a complete plan. Do not label them founder-approved technical decisions until Alex selects the bounded implementation or a later decision records acceptance.

## Decisions before the relevant work

| Question | Needed before | Proposed path |
| --- | --- | --- |
| What Windows configuration, Linux guest and macOS test access are available? | P0/P1 and each platform's qualification | Inventory the one Windows machine; select a Linux desktop VM; arrange a Mac or remote tester; mark gaps explicitly |
| Can the 2D art meet the target? | Broader asset production | Review one styled animated sequence in P2 |
| Which exact runtime, backend, model artifact and settings? | Downloads/qualification | Pin verified identities after provenance and compatibility checks |
| Are candidate hardware/performance thresholds acceptable? | Frozen evaluation | Approve the declared protocol before interpreting results |
| Is the complete build worth its revised effort? | P3 onward | Review P0-P2 evidence and revised estimate |
| What code/art license and distribution channel? | Public source/binary release | Keep private until rights and release decision are settled |
| Are Larger or audio needed now? | Additional scope | Defer unless specifically selected; Linux/macOS are already selected targets |
| Multiplier values and handling of lucky runs | Multipliers before release | Formula and best-score rule set for P3 (above); set multipliers from frozen qualification; revisit whether best score alone hides lucky runs |

## Change rules

Update the owning document once and link to it; do not maintain independent specifications in issue bodies or the website brief. Record decisions with date, evidence and the changed tradeoff. A failed proof can change a proposed tool; it cannot silently remove local operation, honest feedback or the selected product purpose.

Keep design targets distinct from test results, implementation status and publication status. Mark packages complete only with their exit evidence. Record a release only after the exact artifact is approved and available through the stated channel.

## Planning revision

October 22, 2026: expanded the selected brief into a portable product, lesson, interaction, architecture, runtime, delivery and verification plan at Alex's request. No app implementation, compatibility result, code-license decision, repository creation or release is claimed.

October 23, 2026: Alex selected cross-platform desktop scope with primarily Windows testing, suggested Linux virtualization, removed project caps, and retained repository creation/migration ownership. Hardware/platform test results remain unrecorded. Runtime safety bounds, responsiveness targets and release verification remain product requirements rather than project-effort limits.

October 24, 2026: after the P1 smoke runs showed that small models rarely ask clarifying questions, Alex set the core loop: players prompt the robot to a goal over turns (one Run per turn), the room keeps partial progress, and a met objective scores by turns times a model difficulty multiplier. Lessons remain teaching levels. This replaces the earlier no-score progression and the rule that every retry restores the starting room. The multiplier source, the clarification requirement by tier and local-only scores are recommendations above, not yet approved.

October 24, 2026 (later): at the P0-P2 checkpoint Alex passed the P2 visual proof, adopted the compact decoding grammar, selected Gemma 4 E4B for P3, set the P3 score formula, chose Vulkan with CPU fallback, and chose an unsigned NSIS installer with one real download test.

October 26, 2026: Alex explicitly stated "P3 fully accepted" for the latest private
Windows lesson 1 prototype, including Enter-to-send input, the fresh composer,
compact prompt history and removal of explanatory notes. P3's founder/screen/clarity
acceptance gates are closed and P4 is next. Network-disabled testing remains
deferred/unverified and no additional beginner observation is claimed. Acceptance
records these evidence limits; it does not invent test results, close P1 model
qualification or authorize public release. The repository's docs/verification.md
owns the exact accepted artifact hashes and executed evidence.

October 26, 2026 (P6 continuation): Alex selected the policy in P6.md ("Use this
policy"). E4B keeps all existing default-model gates and Balanced latency targets.
The Qwen harder candidate keeps validity, deterministic safety/integrity,
responsiveness, >=90% clear-task completion and >=80% in each lesson; clarification,
interactive/supplied continuation and impossible-request results are reported
separately. This selects evaluation policy, not model promotion. Both multipliers
remain provisional 1.0 and Light remains unqualified. Alex then selected "Record
these blockers; finish local work" for Linux desktop/Mac access, three beginner
testers and network-disabled testing. Those checks stay unverified; the decision
does not turn them into passes or approve P4/P5, P6/P7 or release.

October 29, 2026 (level expansion): Alex requested more levels with increasing
difficulty and selected three additions: 4 Give context, 5 Coordinate deliveries,
6 Combine requirements. The selected product scope is now six lessons in the
same room. Level 6 combines two cube-to-dock assignments, strip avoidance and a
24-energy budget. This supersedes the original three-lesson limit, without
changing the offline purpose, simulator authority, cross-platform targets or
release boundaries. Earlier three-lesson model and offline evidence retains its
original scope; the added lessons need separate checks and model qualification.


October 29, 2026 (second expansion): Alex requested “build me 14 more
lessons/levels.” The selected scope is twenty authored levels. The continuation
keeps the original six identities and adds multiple restrictions, reserves,
three-cube assignments, manifests, occupied docks, buffers, divider walls and
multi-turn rotations. Existing actions, the 12-action turn limit, local/offline
purpose, save formats, score formula and cross-platform targets stay selected.
Development/model checks are separate from learner acceptance and qualification;
no commit, push, download, hosted CI or release was requested.


October 29, 2026 (equipment expansion): Alex requested ten more levels with
increasing difficulty and new mechanics. Selected scope becomes thirty levels.
L21–L30 introduce pressure-plate gates, limited-use chargers triggered by
placement, and heavy carrying steps, then combine them into relay/reassignment
puzzles. The simulator owns every gate, charge and energy transition. No new
action kinds, native command capabilities, downloads or cloud services are
needed. Prompt p6-mechanics-1 adds equipment rules only when equipment is present;
compact/3 and the twelve-action bound remain. Old turn/pair replay remains
supported; exact reruns require current-prompt records. Earlier qualification
and learner acceptance keep their original scope. No commit or push requested.


October 29, 2026 (seventy-level puzzle campaign): Alex requested seventy varying
levels of increasing difficulty, progressively less guidance and more mechanics.
Selected scope is now one hundred levels. The continuation adds seven chapters,
keyed sockets, memory gates, multi-plate AND gates, atomic single-hop cube
transfers and directional floor entry, then combines them with earlier mechanics.
Boards expand within bounded 6×6–8×8 sizes; later vaults use four cubes. Optional
clues fade from three to two to one, then none for levels 76–100. Automatic
feedback states facts and never prints a solution sequence; goals/rules remain
available. Source tuning and authored solution witnesses are developer-only;
no solver or procedural generation runs in play. The three actions, turn safety
bounds, score formula, offline purpose and native capability surface stay.
Development feasibility, goal-only model results and learner difficulty are
separate claims. Prior qualification/acceptance is not extended. No commit,
push, model download, hosted CI or release requested.
