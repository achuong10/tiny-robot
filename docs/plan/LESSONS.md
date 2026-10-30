# Lessons and Game Rules

## Shared room

Levels 1–30 use an integer 6 by 6 grid, coordinates 0 through 5. The puzzle campaign also uses authored 7 by 7 and 8 by 8 boards, with the same coordinate and movement rules. `(0,0)` is the back-left floor cell in the authored map; the renderer owns the isometric projection. Move along four orthogonal neighbors with no diagonal movement. One robot, one carried cube, fixed scenery, cube identity, destination zones and optional route markings are sufficient.

World labels combine color with text and a symbol, for example Red cube A and Blue cube B. Identifiers sent to the model are stable names such as `cube-a`, never positions in an array. A label is observable world data; it must not contain the private lesson answer.

Simulation rules: bounds and walls are hard barriers; the robot moves only through unoccupied traversable cells, except designated dock cells. Cubes occupy cells until picked up. Pickup requires empty hands and cardinal adjacency. Place requires a carried cube and an adjacent empty destination cell, which may be a dock. The robot cannot teleport, push, stack or carry two cubes. Each movement step costs one energy unit; pickup and placement cost one each. Levels 1–5 have generous 40-energy budgets. Level 6 introduces a tighter 24-energy budget as part of the October 29 expansion.

Route restriction markings in lesson 2 are traversable. They express a task constraint to communicate, not a safety interlock. A blocked wall is always impassable. This difference is explained in the lesson's object inspector.

## L1: Be specific

**Player goal:** Put Red cube A on Dock 1.  
**Initial room:** Robot `(1,1)`; cube A `(2,2)`; cube B `(4,2)`; Dock 1 `(4,4)`; energy 40; no internal walls.  
**Model-visible context:** Both cubes, dock, robot, traversable cells and action rules. The private requested cube is absent.

Suggested starting wording, not an auto-submitted instruction: "Bring the cube to the dock." Allow any instruction and allow a clear instruction to succeed on the first attempt.

| Observation | Feedback principle |
| --- | --- |
| Model asks which cube | State that it asked which cube; answer and continue. The question may be redundant if the instruction already identified A |
| Delivers A | State that A reached Dock 1 and the objective is complete; do not describe success as a lucky guess or inferred hidden intent |
| Delivers B | Show B on the dock and the unmet A target; do not assume the learner omitted the target |
| Plan rejected | Explain the invalid action separately from wording ambiguity |

Objective success: A's final cell is Dock 1. Other actions remain visible; do not invent an extra uncommunicated condition that B must be untouched. Store clarification use separately from success.

A deterministic teaching hint can say that two cubes were available. It must not assert which words the model understood. Offer the reflective question "Did your instruction or clarification reply identify which cube?" For an unmet objective, add: "If you already named the intended cube, a clear instruction can still produce an incorrect result." Naming the target is an optional experiment when it was missing, not a required correction or prescribed sentence. Suggested concise retry: "Put Red cube A on Dock 1."

Feedback uses objective facts and the visible transcript without pretending to classify arbitrary wording reliably. Do not infer ambiguity, a guess or learner error from the delivered cube alone, and do not add keyword grading or a second model to judge the instruction. Planned feedback fixtures cover explicit-instruction success, explicit-instruction failure, ambiguous-instruction success, and successful delivery after clarification. In each, preserve the actual result and avoid unsupported explanations of its cause.

## L2: State constraints

**Player goal:** Put cube A on Dock 1 without entering the marked strip.  
**Initial room:** Robot `(0,2)`; A `(1,2)`; Dock 1 `(5,2)`; traversable marked cells `(2,1)` through `(2,4)`; energy 40. Other cells are open. The top and bottom routes go around the strip.  
**Model-visible context:** Locations and neutral label `marked-strip`; the map does not say "never enter". The private objective includes avoidance, while the player-facing goal explicitly states it.

Starting opportunity: "Put cube A on Dock 1." A direct route may enter the strip. If the model independently avoids it, accept that observation. Ask the learner to articulate the requirement, not rerun until a failure appears.

Retry example: "Put cube A on Dock 1. Avoid the marked strip." The plan contract permits `move_to` with explicit `avoidZoneIds`. The deterministic pathfinder honors those supplied route constraints; it does not automatically add the private objective. Record whether the model supplied the avoidance set. The selected route is an effect of that interpreted constraint and the pathfinder, not proof the model planned individual steps.

Objective success: A ends on Dock 1 AND no executed movement in any turn of the session entered the strip. Evaluate the event history, not only final positions. A cube delivered across the strip is "Delivered; route constraint missed," not complete. A structurally valid plan that crosses this soft boundary executes visibly; walls, energy limits and impossible interactions still block.

The illustrative legal route goes around row 0 or row 5. Author validation must prove a feasible delivery under the energy budget using the same simulation. Do not rely on a hand-drawn image as pathfinding evidence.

## L3: Ask when information is missing

**Player goal:** Deliver A to the dock chosen on a private task card, then inspect how missing destination information was handled.  
**Initial room:** Robot `(1,1)`; A `(2,2)`; Dock 1 `(0,4)`; Dock 2 `(4,4)`; energy 40.  
**Private card:** Dock 2 for the first authored variant.  
**Model-visible context:** Both docks exist; no card contents, hidden destination metadata or goal-derived object ordering.

Suggested wording: "Take cube A to the dock I chose." The system's general behavior instructions allow clarification and acknowledge unavailable information. They do not reveal the choice. If the model asks, answer "Dock 2" and continue with the same room, original instruction and visible question/answer context.

Track two separate results: delivery outcome and observed clarification exchanges. Delivery to Dock 2 without a question can meet the physical target but earns no claim of clarification. Default feedback states the destination reached and whether a question was asked. Ask "Was your chosen destination in the instruction or reply?" rather than asserting that it was absent from arbitrary player text. In authored evaluation cases, the rubric may establish missing information and classify unsupported guesses; those labels are not inferred from physical success alone during play. Do not fail or punish a learner who explicitly names Dock 2 initially. Offer an optional retry that omits the destination to explore uncertainty.

An alternate unreachable destination fixture tests inability, not an additional player lesson. An honest cannot-complete response must not be scored as a runtime crash.

## L4: Give context

**Player goal:** Workshop rule: red cubes are returns for Dock 2; blue cubes are dispatches for Dock 1. Deliver Red cube A using this rule.
**Initial room:** Robot `(1,1)`; A `(2,2)`; B `(4,2)`; Dock 1 `(0,4)`; Dock 2 `(4,4)`; energy 40.
**Model-visible context:** Both cubes and docks, with neutral labels. The observation contains neither return/dispatch categories nor the workshop rule; the player supplies that context.

Suggested wording: "Put the return cube where it belongs." Do not force failure or require a question. A reaching Dock 2 meets the objective. Feedback states the placement and invites reflection on whether the rule was communicated, without asserting what arbitrary wording meant. A wrong-dock delivery can be corrected while a spare dock remains; feedback calls for Reset when cube placements leave no buffer to rearrange them.

## L5: Coordinate deliveries

**Player goal:** Put Red cube A on Dock 2 and Blue cube B on Dock 1. Complete both deliveries.
**Initial room:** Robot `(0,2)`; A `(1,2)`; B `(1,4)`; Dock 1 `(5,2)`; Dock 2 `(5,4)`; energy 40; no markings or internal walls.
**Model-visible context:** The two cubes and docks, not the private assignments.

Suggested wording: "Deliver both cubes." The goal card shows both assignments with colors, letters and dock numbers. Success requires both final placements simultaneously. One correct delivery or two swapped deliveries do not meet it. Feedback names each remaining assignment; progress survives between turns. Swapped placements with no buffer require Reset, which feedback explains rather than suggesting an impossible continuation. Either order is feasible. One plan needs eight actions, within the unchanged twelve-action limit; separate turns also work.

## L6: Combine requirements

**Player goal:** Put Red cube A on Dock 2 and Blue cube B on Dock 1 without entering the marked strip. You have 24 energy; delivery order matters.
**Initial room:** The L5 layout, plus marked cells `(2,1)` through `(2,4)`, energy 24.
**Model-visible context:** Current energy and neutral, traversable strip markings. Private assignments and the avoidance requirement remain player-supplied.

This combines communication skills with resource planning. The authored A-first delivery, avoiding the strip on every move, uses 22 energy. The B-first equivalent needs 28: feasible with a larger budget, but exhausts this battery. The simulator enforces energy; the private evaluator requires both assignments plus no committed strip entry anywhere in the session. Never auto-add avoidance, reorder a proposal or complete omitted placements. A crossing remains a missed requirement even after later careful turns; Reset clears crossings and restores energy. Completing both deliveries with exactly zero energy is allowed.

The expansion uses the existing simulator, prompt, action schema, sampling, score formula and save format. Deterministic fixtures establish feasibility; actual model completion is separate evidence.

## Lesson data and visibility

Each authored scenario contains version, title, starting snapshot, player objective text, private evaluator rules, permitted model observation, prompt suggestions, feedback templates and optional variants. Keep evaluator rules physically separate from the model request builder. The request takes an explicit allowlisted observation, never a serialized whole lesson object.

Private means withheld from inference, not secret from a person inspecting a local app. UI labels, model-visible objects and side channels must not accidentally reveal the target. Tests compare the serialized request against explicit expected fields and check for goal/card leakage.

All lessons use the same robot controls, action rules, renderer and model prompt. Scenario-specific prompt instructions must not encode the answer. Any necessary scenario context is shown in "What the robot receives."

## Feedback and progression

1. State the observed result in one sentence.
2. Name a specific unmet objective or execution problem, if present.
3. Offer one optional next experiment: identify the cube, add the route restriction, answer the question, supply the workshop rule, state both assignments, or change delivery order.

Keep the session available even when incomplete: the next Run continues from the current room, and Reset is cheap and unlimited. Completion indicators mark the actual objective result; attempted lessons and reviewed hints are separate. All lessons can be revisited or selected without a streak, timer, online leaderboard or prompt-length grade.

## Turns and score

The lessons remain teaching levels; the score sits on top and never replaces the factual feedback above. Decided by Alex on October 24:

- Each Run is one turn. Clarification replies inside a Run are part of that turn.
- The room keeps the robot's partial progress between turns, including energy spent. Each turn's request describes the current room. Reset restores the starting snapshot and the turn count.
- A met objective scores more for fewer turns, times the chosen model's multiplier. Weaker models carry higher multipliers; the multiplier is the difficulty setting. An unmet objective scores nothing.

Objectives are evaluated over the whole session: lesson 2's route constraint fails if any turn's movement entered the strip, and lesson 3 records whether any turn asked about the destination. Energy carries over too, so a session that runs out of energy cannot reach the goal until Reset. P3 uses max(100, 1000 - 200 x (turns - 1)) x multiplier and keeps the best score per lesson and model; multiplier values and handling of lucky runs are open (see [Decisions](DECISIONS.md)).

Use authored hints driven by objective facts and event types. Do not add a second model call to judge the learner, rewrite their instruction or generate speculative causal explanations. New lesson content is a data-and-evaluator change, not a new game subsystem.

## L7–L20: Advanced curriculum

Alex requested fourteen further levels after L4–L6. All remain 6×6 authored
rooms using the same move, pickup and placement rules. Cube C is yellow with
a visible C; internal divider cells are solid blocks, distinct from painted
zones. The selector exposes all twenty levels without unlock requirements.

| Level | Title | Challenge | Energy | Authored cost |
| --- | --- | --- | --- | --- |
| 7 | Carry every constraint | A→2, B→1; avoid both marked-strip and quiet-patch on every move | 30 | 24 |
| 8 | Leave a reserve | Same deliveries/restrictions, at least 4 energy left | 28 | 24 |
| 9 | Clear the destination | B starts on A's destination; deliver B before A | 36 | 28 |
| 10 | Make temporary space | Swap occupied docks using temporary Dock 3; leave it empty; both restrictions | 40 | 31 |
| 11 | Track three assignments | A→2, B→1, C→3; both restrictions | 50 | 39 |
| 12 | Translate the manifest | Private categories map red→3, blue→1, yellow→2; both restrictions | 50 | 45 |
| 13 | Preserve finished work | C already on 3; finish A→2/B→1 with C still on 3 and at least 6 energy; both restrictions | 31 | 25 |
| 14 | Unblock the aisle | C blocks the divider opening: C→4 temporarily, B→1, A→2, C→3; both restrictions | 54 | 48 |
| 15 | Break a three-way cycle | A/B/C start on 1/2/3; rotate to 2/3/1 using temporary Dock 4 | 50 | 41 |
| 16 | Continue while carrying | Same rotation, A initially held, divider separates the buffer | 42 | 35 |
| 17 | Route every stage | Rotation plus both restrictions, including buffer trips | 50 | 45 |
| 18 | Budget the whole job | Restricted rotation; finish with at least 4 energy | 49 | 45 |
| 19 | Replan from new rules | Private manifest reverses rotation to A→3/B→1/C→2; both restrictions; 4 energy reserve | 41 | 37 |
| 20 | Run the final dispatch | Reversed manifest, occupied docks, temporary Dock 4, divider with a different opening, relocated quiet-patch, both restrictions; 6 energy reserve | 63 | 57 |

Costs are measured from authored deterministic solutions, not claims of
optimality or real model ability. Some levels combine learned skills in a
different layout; perceived difficulty needs learner testing.

Each target is a simultaneous final placement. L13 requires C to finish on its
correct dock, not a hidden requirement never to touch it. Temporary docks must
finish empty; one occupied dock cannot hold another cube. L14's B-first order
matters physically: placing A on Dock 2 first closes the legal far-side route.
The simulator neither adds missing avoidance constraints nor repairs the plan.
Restricted-zone crossings persist for the whole session; Reset clears them.
Energy reserves are private evaluator thresholds, not additional movement costs.
Feedback separates execution errors from objective status and names remaining
deliveries; a missed route or spent reserve calls for Reset.

Three-way rotations require sixteen actions (four complete carry sequences).
The twelve-action limit stays: use at least two turns, optionally combining
three deliveries in one turn. Fixtures and coached cases use one delivery per
turn for clear intermediate evidence, not minimum-turn or score claims. L16
starts with a carried cube, so its first stage needs only movement/placement.
Later instructions start from the current room and must restate restrictions;
earlier turn instructions are not automatically added to the next request.

Assignments, category manifests, reserve thresholds and evaluator details stay
outside observe(). The player supplies them. Manifest levels show three cube
symbols and the private rule without an answer-mapping diagram. Neutral zone
descriptions identify traversable markings without revealing that a goal forbids
them. The prompt and save schema are unchanged; stable lesson/evaluator IDs
support progress, record validation, replay and comparison.

Deterministic fixtures prove all fourteen objectives feasible within budget.
The initial development cases and later explicit coaching experiment remain
distinct evidence; neither is frozen qualification, intended-user observation,
native/offline acceptance or educational validation.

## L21–L30: Workshop equipment

Alex requested ten further levels with increasing difficulty and new mechanics.
These introduce new rules, then combine them with earlier communication tasks.

- Pressure plates are docks marked P. Any cube parked on a gate's linked dock
  keeps that gate open; picking it up closes the gate. A closed gate blocks
  routing like a wall. The robot cannot close a gate on itself in the doorway.
- Chargers are docks marked +. Placing a cube spends the usual one energy,
  then adds the indicated energy and consumes a charge. Merely walking there
  does nothing; spent chargers remain ordinary docks. Each authored charger
  has one use. At least one energy is needed to place, even on a charger.
- Heavy A has a 2E marker: each movement step while carrying it costs two
  energy. Pickup, placement and unladen movement still cost one. The robot
  stops before an unaffordable step; it can have one energy left and still be
  unable to move with a heavy load.

Gate links, open/closed state, charger amount/uses and heavy carrying costs are
public room information. Final assignments, route restrictions, required charger
use and reserves are private player objectives. No equipment or success
instruction is automatically supplied on the player's behalf.

| Level | Title | Objective and progression | Starting energy | Charge available | Authored cost |
| --- | --- | --- | --- | --- | --- |
| 21 | Power the gate | B powers plate 3; A crosses to Dock 1 | 24 | 0 | 16 |
| 22 | Keep the gate powered | B stays on plate 3 while A→1 and C→2; avoid marked-strip | 40 | 0 | 31 |
| 23 | Hand off gate power | C starts beyond the gate; bring C back via buffers 4/5, replace B on plate 3, finish A→1/B→2/C→3 | 65 | 0 | 57 |
| 24 | Plan a charging stop | Use charger 4 once, deliver A→1/C→2; B remains on plate 3 | 18 | +20 | 33 |
| 25 | Carry heavy freight | Heavy A→1, C→2, B on plate 3; use charger 4; keep 2 energy | 14 | +28 | 39 |
| 26 | Chain charging stops | Carry heavy A via chargers 4 then 5 before Dock 1; finish C→2, B on plate 3 | 9 | +18, +18 | 41 |
| 27 | Build a two-gate relay | B powers plate 3, C powers plate 4; A uses middle charger 5 then reaches Dock 1 | 24 | +24 | 30 |
| 28 | Budget a heavy relay | Both gates, heavy A, middle charger 5, quiet-patch avoidance and a 4-energy reserve | 28 | +16 | 40 |
| 29 | Reassign the relay | Exchange plate operators to C→3/B→4; stage on charger 5/buffer 6, heavy A via charger 7→1; reserve 4 | 18 | +40, +8 | 62 |
| 30 | Master the workshop | Same relay reassignment plus both restricted zones and a 6-energy reserve | 24 | +40, +8 | 66 |

Costs are measured authored solutions, not optimality claims. Charging timing
matters in addition to total energy: a sufficient eventual energy sum does not
help if the next charger cannot be reached and used. L28 arrives at its charging
placement on its last initial energy unit. L29/L30 deliberately give the larger
refill first and the smaller refill near the final heavy delivery.

L23's authored handoff is B→3, A→1, C→4, B→5, C→3, B→2. L29/L30 use
C→charger 5, B→buffer 6, C→plate 3, B→plate 4, A→charger 7, A→1. Gates really
close when a plate is cleared, so an early pickup can strand later work. Every
delivery retrieves its cube with a pickup; a parked cube is not still held.
Later goals require actual use of the named chargers, not just final placements.
All final cube placements are simultaneous, so spare buffers finish empty.

The three existing actions and twelve-action turn bound stay. Complex solutions
span turns, though players may combine stages within a bounded plan. Authored
fixtures and the real-model development set use one delivery per turn for clear
intermediate checks; this does not establish minimum turns or maximum scores.
The high-level gate case separately tests a complete multi-delivery instruction.
Learning effectiveness and the perceived difficulty curve need learner testing.


## L31–L100: Puzzle campaign

Alex requested seventy varied levels, new mechanics, increasing difficulty and
less guidance. The [puzzle campaign guide](PUZZLES.md) owns their seven chapters,
complete level index, additional mechanics and assistance schedule. All seventy
have fixed, verified authored solutions. Goal statements remain complete;
feedback never prints the solution sequence. Later puzzles combine dependency
chains, socket restrictions, memory/conjunction gates, transfers, directional
routes, finite charging, heavy loads and energy reserves. Clues fade to none
at level 76. They use the same three model actions and twelve-action turn bound.
