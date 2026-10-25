# Lessons and Game Rules

## Shared room

Use an integer 6 by 6 grid, coordinates 0 through 5. `(0,0)` is the back-left floor cell in the authored map; the renderer owns the isometric projection. Move along four orthogonal neighbors with no diagonal movement. One robot, one carried cube, fixed scenery, cube identity, destination zones and optional route markings are sufficient.

World labels combine color with text and a symbol, for example Red cube A and Blue cube B. Identifiers sent to the model are stable names such as `cube-a`, never positions in an array. A label is observable world data; it must not contain the private lesson answer.

Simulation rules: bounds and walls are hard barriers; the robot moves only through unoccupied traversable cells, except designated dock cells. Cubes occupy cells until picked up. Pickup requires empty hands and cardinal adjacency. Place requires a carried cube and an adjacent empty destination cell, which may be a dock. The robot cannot teleport, push, stack or carry two cubes. Each movement step costs one energy unit; pickup and placement cost one each. Scenario energy budgets below are deliberately generous; battery optimization is not a fourth v1 lesson.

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

## Lesson data and visibility

Each authored scenario contains version, title, starting snapshot, player objective text, private evaluator rules, permitted model observation, prompt suggestions, feedback templates and optional variants. Keep evaluator rules physically separate from the model request builder. The request takes an explicit allowlisted observation, never a serialized whole lesson object.

Private means withheld from inference, not secret from a person inspecting a local app. UI labels, model-visible objects and side channels must not accidentally reveal the target. Tests compare the serialized request against explicit expected fields and check for goal/card leakage.

All lessons use the same robot controls, action rules, renderer and model prompt. Scenario-specific prompt instructions must not encode the answer. Any necessary scenario context is shown in "What the robot receives."

## Feedback and progression

1. State the observed result in one sentence.
2. Name a specific unmet objective or execution problem, if present.
3. Offer one optional next experiment: identify the cube, add the route restriction, or answer the question.

Keep the session available even when incomplete: the next Run continues from the current room, and Reset is cheap and unlimited. Completion indicators mark the actual objective result; attempted lessons and reviewed hints are separate. All lessons can be revisited or selected without a streak, timer, online leaderboard or prompt-length grade.

## Turns and score

The lessons remain teaching levels; the score sits on top and never replaces the factual feedback above. Decided by Alex on October 24:

- Each Run is one turn. Clarification replies inside a Run are part of that turn.
- The room keeps the robot's partial progress between turns, including energy spent. Each turn's request describes the current room. Reset restores the starting snapshot and the turn count.
- A met objective scores more for fewer turns, times the chosen model's multiplier. Weaker models carry higher multipliers; the multiplier is the difficulty setting. An unmet objective scores nothing.

Objectives are evaluated over the whole session: lesson 2's route constraint fails if any turn's movement entered the strip, and lesson 3 records whether any turn asked about the destination. Energy carries over too, so a session that runs out of energy cannot reach the goal until Reset. P3 uses max(100, 1000 - 200 x (turns - 1)) x multiplier and keeps the best score per lesson and model; multiplier values and handling of lucky runs are open (see [Decisions](DECISIONS.md)).

Use authored hints driven by objective facts and event types. Do not add a second model call to judge the learner, rewrite their instruction or generate speculative causal explanations. New lesson content is a data-and-evaluator change, not a new game subsystem.
