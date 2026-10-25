# Visual and Interaction Design

## Selected reference

![Selected direction A: warm stone isometric room, rounded white robot, red and blue cubes, dock, concise green controls](assets/direction-a.png)

Alex selected this concept on October 22, 2026. It defines the visual target, not a working screenshot, tested output, finished sprite sheet or exact UI specification.

The room should feel like a small tactile toy on a desk: warm stone floor, soft shadows, rounded white robot with a dark face and readable eyes, restrained greenery, saturated task objects, cream cards and deep green actions. Keep the visual charm while reducing decorative asset production. The reference's smooth lighting can be baked into sprites and scenery; it does not require runtime 3D.

## Layout

| Surface | Composition | Essential controls |
| --- | --- | --- |
| Model setup | Three restrained model cards and one selected details panel | Download, cancel, use installed model, license/details |
| Play | Slim header; large room on left; goal card on right; wide input below | Lesson picker, model badge with multiplier, turn count, Run/Stop, Reset, Compare |
| Clarification | Short question beside robot and mirrored near input | Text reply; chips only for model-returned valid option IDs |
| Result | Room remains visible; goal card shows outcome; optional details drawer | Next turn or Reset, score on a met goal, Compare, next lesson |
| Comparison | Two compact attempt summaries above one shared replay room | A/B replay toggle, play/pause, step, changed wording |
| Model management | Installed/downloadable catalog and disk status | Switch, remove, retry download; leave progress intact |

Proposed composition at 1440 by 900: 64 px header, roughly 72% room/28% goal workspace, 110-150 px input/result area. At 1280 by 720, reduce decoration and use a collapsible details drawer rather than shrinking controls. At narrower widths, stack goal and input below the room with normal scrolling. Mobile gameplay is not a v1 support promise, but no essential state should be inaccessible when the desktop window is narrowed or zoomed.

Do not add permanent debug panels, token counters, terminal output, multi-column dashboards or long instructions to the main play screen. Details should explain the attempt when requested.

## Visual tokens to start the proof

These are proposed art tokens, not verified accessibility results: background `#F7F1E7`, panels `#FFFCF6`, primary text `#203C32`, primary action `#2E634B`, neutral border `#DDD4C4`. Use red and blue for cubes, never as their sole identity. Validate contrast in the real renderer and DOM before approval.

Use bundled/system sans-serif typography, strong 24-32 px lesson/goal headings, 16-18 px body and controls, readable labels, 12-20 px card corners, soft low-opacity shadows and a consistent spacing scale. Provide focus outlines that remain visible on cream and green surfaces. The room gets visual richness; control surfaces stay calm.

## Small asset inventory

| Asset | Minimal construction | Acceptance |
| --- | --- | --- |
| Room | One clean floor/wall composition plus separate foreground occluders | Empty room remains attractive; no baked movable robot/cubes or UI text |
| Robot | Four directional views on identical canvas/pivot, with separable face/carry anchor | Consistent proportions and lighting in all four directions |
| Expressions | Idle, waiting, questioning, carrying, success and blocked cues | Readable small; no implication of real emotions or understanding |
| Cubes | Two matched sprites with text/symbol labels in DOM/overlay | Clear identity on floor and in hand |
| Dock | Reusable sprite plus number/label overlay | One or two instances, same art |
| Marked strip | Floor overlay with pattern and label | Distinct from an impassable wall |
| Scenery | Reuse a few plants/stones already in the room composition | Does not obstruct task objects or their labels |
| UI icons | Small consistent set for run, reset, stop and replay | Text or accessible labels for each |

Use original or appropriately licensed assets. Track creator/source, allowed use and edits. If generating raster art later, first approve one robot turnaround and one empty room. Extract/rebuild production assets with transparent backgrounds, matched pivots and lighting; the flattened concept image cannot serve as an interactive room with independently moving objects. No full animation sheet until the static views are consistent.

Four directional views plus translation, bobbing, eye changes and arm/carry offsets are the preferred first implementation. Add only the frames needed when these fail visual review. Hand-authored vector overlays are appropriate for labels and routes; generic geometric placeholders are temporary proof assets and cannot silently become the final look.

## Motion and game feel

Target motion ranges for the first proof: turn 100-180 ms; move one tile 180-300 ms; pickup/place 250-400 ms; brief success acknowledgment under one second. Tune after watching real sequences. Motion must make action order legible rather than slow every attempt.

Use small anticipation on pickup, stable carrying position, contact shadows, smooth turns and a restrained dock pulse. Idle motion can stop while typing. No forced camera shake or dramatic failure animation. Optional short audio cues are a final polish option only; all state changes must work muted. Ship silent if audio rights or packaging add disproportionate effort.

The renderer animates committed transitions, not model prose. At action boundaries the visible pose agrees with simulation state. Stop completes or snaps the current microstep and cancels the remaining queue. Replay at 1x/2x or step mode uses stored events. Reduced motion removes bobbing and bounce and uses immediate or simple transitions without changing results.

## Accessible interaction

Controls, goal, object list, model status, question and trace use semantic DOM outside the canvas. Provide a keyboard-accessible object list synchronized with highlights in the room. Every task can be understood from text labels and state summaries; pointer hover and color are never required. Announce major transitions, not every animation frame. Restore focus after dialogs and put focus on clarification input when appropriate.

Run uses a visible button and Ctrl/Cmd+Enter; normal Enter remains available for composing multi-line instructions. Include visible keyboard help. Use roughly 44 px touch/click targets, test 200% zoom, text wrapping, high contrast and reduced motion. Plain text rendering for model output prevents markup from becoming UI commands.

## Visual approval checkpoint

Before producing all lessons, inspect one implemented sequence: idle, move behind a cube, turn, pick up, carry past scenery, place, question and success. Verify sprite depth sorting, carrying offsets, no sliding feet/base, consistent shadow direction, sharp text and no occlusion of labels.

Compare the actual build with the concept at 1440 by 900 and 1280 by 720. The robot must be expressive and the room visually dominant; the app must look like the selected game, not an administrative dashboard. Alex reviews the proof before broader asset production. If 2D cannot meet this bar, evaluate a fixed-camera 3D scene as a deliberate renderer substitution while preserving simulation and UI contracts. Check the selected presentation in each target's native webview; Windows approval alone does not establish Linux or macOS fidelity.
