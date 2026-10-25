# Product and Scope

## Purpose

Help a beginner experience how instructions, missing information, constraints and model limitations affect an AI system's behavior. The learner should leave able to name a target, state an important constraint, recognize when clarification is useful, and check the result instead of trusting confident text.

The learning loop is the product. The player prompts the robot toward a goal; the robot interprets each prompt into a small set of bounded actions and the game carries them out. Each Run is a turn, the room keeps whatever progress the robot made, and reaching the goal in fewer turns scores more, multiplied by the chosen model's difficulty: weaker models carry a higher multiplier. The robot makes consequences visible and inviting; model switching makes differences inspectable. For Gecko Road, the finished project should demonstrate AI interaction design, controlled execution, evaluation and a polished local delivery experience. Adoption, educational effectiveness and hiring value remain hypotheses until observed.

Initial audience: curious adults and older learners able to type short English instructions on a personal computer. English-only teaching copy and evaluation initially. Do not market this as a validated children's curriculum or comprehensive explanation of all AI.

## Finished first version

| Area | Minimum complete behavior | How to keep it small |
| --- | --- | --- |
| Installation | Cross-platform desktop app for Windows, Linux and macOS; choose, download, verify and load a compatible model, with recovery | Shared core and platform-specific packages; Windows primary testing; download weights separately |
| World | One attractive isometric room, one robot, labeled cubes, docks and reusable route markers | One grid, fixed camera, small asset set, authored layouts |
| Lessons | Specificity, constraints and clarification | Three configurations of the same room; no level editor |
| Instruction | Short text, optional prediction, Run, Stop, clarification reply | One active request; bounded conversation per attempt |
| Feedback | Objective status, concise factual explanation, proposed versus executed actions | Authored feedback from game events; optional details drawer |
| Turns | Each Run is one turn from the room's current state; partial progress stays; Reset restores the starting room and starts a new count | Immutable starting snapshot plus the ordered turns of the session; no undo tree |
| Score | On a met objective: fewer turns score more, times the model's multiplier; unmet scores nothing; best score per lesson and model kept locally | One authored formula; multipliers fixed in the bundled catalog; no online board |
| Prompt comparison | Changed wording, matched configuration, paired outcomes and replay | Two cards and one shared replay viewport |
| Model comparison | Select another installed model and rerun from identical input context | Sequential runs; only one loaded model |
| Progress | Remember completed lessons, settings and recent attempts locally | Versioned JSON files; no accounts or database server |
| Finish | Completion screen, lesson revisit, clear limitations and model management | Three lessons available without grind or rewards economy |

A tiny catalog should contain qualified Light and Balanced choices. An optional Larger choice is included only if it passes qualification; it is never necessary to complete a lesson. At least two qualified models are needed to deliver the intended switching/comparison experience. If only one passes, label the build a prototype and revisit the plan instead of calling v1 complete.

## User journey

### First session

1. Open a normal desktop application. A short explanation says the selected model downloads once and then runs locally. Show the expected download and disk requirements before consent.
2. Model chooser presents Light, Balanced and, if qualified, Larger, each with its score multiplier as the difficulty. Show actual model names, recommendations tied to tested hardware, size and details. Unsupported/unmeasured hardware gets uncertainty, not a false compatibility badge.
3. The player explicitly starts one download. A progress view can be canceled. Verification and loading are distinct stages. Failure preserves completed files and offers a relevant recovery.
4. Open lesson 1. The room, goal and input are immediately visible. One short cue explains inspecting object labels. No mandatory tutorial slideshow.
5. Type an instruction and optionally predict a target/action. Run generates a plan, clarification or cannot-complete response. A valid plan plays automatically in the harmless sandbox; no extra approval per movement.
6. The player observes a result or answers a question. Feedback distinguishes the model's output from the game rules and the actual result.
7. If the goal is not met, the next Run continues from where the robot stopped; Reset restores the starting room and the turn count. Meeting the goal shows turns, multiplier and score. Compare turns or sessions. Continue to the next lesson when ready; all lessons remain selectable.

### Returning session

Load local settings and progress; show the last selected model as loading until actually ready. Resume a lesson from its start, not halfway through an old model request. Saved attempts remain replayable without a model. Replays are labeled recordings and never represented as fresh inference.

### Model comparison

Choose a saved attempt, select another installed model, show what will be held fixed, then rerun. Preserve the original instruction and any selected clarification transcript. If comparing complete interactive attempts, display the differing follow-up exchanges; do not label those a prompt-only comparison. Exact paired-request comparisons use the same supplied transcript for both models.

The model badge stays visible in play and replay. Comparing model responses is not a leaderboard of intelligence. A larger model can be slower or perform worse on a particular task.

## Teaching honesty

- No hidden correct answer in model context. The lesson's private objective is used only by the local evaluator and player UI.
- No keyword-based substitution of fake model behavior. Fixture responses belong to development tests or explicitly labeled demonstrations.
- No forced failure for vague wording. Clarification, a correct guess, a wrong selection and inability are all possible observations.
- No fabricated thought process. Show structured interpretation, selected references, submitted plan and execution trace. Label these as outputs, not access to internal reasoning.
- State explicitly: this game supplies a structured description of the room; the model is not seeing pixels. Changing prompts does not train or update model weights. Each turn starts a fresh conversation about the current room; only the room carries over.
- Distinguish hard world rules from constraints the player must communicate. Game enforcement does not prove the model understood a constraint.
- No score for longer prompts. No guarantee that good instructions always work. No latency or model-quality claims inferred from model size alone.
- The score counts turns and the model's measured difficulty, nothing else. Answering the robot's question within a turn costs nothing, so asking is never penalized. Multipliers come from qualification results, and the game says plainly that small models vary run to run, so one score is one observation.

## Not in v1

Additional rooms, procedural levels, physics, free camera, building mechanics, voice input/output, model training, fine-tuning, multiplayer, avatars/skins, online leaderboards or score sharing, accounts, cloud saves, cloud inference, telemetry, in-app purchases, a model marketplace, user-supplied model URLs, multi-agent orchestration and a reusable creation-engine platform.

Provide context, define success and recognize limits remain later standalone lessons. Brief reminders about context and limitations belong throughout v1 without turning into three extra lesson implementations.

## Completion criteria

The first product is complete only when a new user on supported hardware can install it, finish all three lessons, revise and compare attempts, install/switch between qualified models, quit/reopen with progress intact, and play offline after setup. Exercise two-model comparison on the supported Balanced configuration. A Light-only machine may support one catalog model; retain all three lessons and prompt comparison, and clearly state that model comparison requires a second compatible installed model. It must meet [visual acceptance](DESIGN.md) and [verification gates](VERIFICATION.md). A video, source build or mockup alone is useful evidence but does not satisfy this installed-product definition.
