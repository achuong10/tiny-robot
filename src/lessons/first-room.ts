import type { Attempt } from "../application/attempt.ts";
import type { Action, World } from "../domain/world.ts";
import { sameCell } from "../domain/world.ts";
import { cubeOn, executionProblem, outcomeFeedback, progressFeedback } from "./lesson.ts";
import type { Evaluator, Feedback, Lesson, LessonInfo } from "./lesson.ts";

export function createFirstRoom(): World {
  return {
    size: 6, robot: { x: 1, y: 1 }, held: null, energy: 40,
    cubes: [
      { id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 4, y: 2 } },
    ],
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 4, y: 4 } }],
    walls: [], zones: {},
  };
}
// Lesson 1 as shown to the player. The goal text is player-facing only; the
// model request is built from observe(world) and never sees it.
export const FIRST_LESSON = {
  id: "first-room", version: 1, number: 1, title: "Be specific",
  goal: "Put Red cube A on Dock 1.", suggestion: "Bring the cube to the dock.",
  zoneDescriptions: {}, create: createFirstRoom,
} as const satisfies LessonInfo;
// Scripted delivery of one cube to Dock 1; not model output.
export const scriptedDelivery = (cubeId: string): readonly Action[] => [
  { kind: "move_to", targetId: cubeId, avoidZoneIds: [] },
  { kind: "pick_up", objectId: cubeId },
  { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] },
  { kind: "place", destinationId: "dock-1" },
];
export const deliveryFixture: readonly Action[] = scriptedDelivery("cube-a");
export const objectiveComplete = (world: World): boolean => cubeOn(world, "cube-a", "dock-1");

export const firstRoomEvaluator: Evaluator = {
  id: "first-room-delivery", version: 1, card: null,
  evaluate: (world, facts) => {
    const delivered = objectiveComplete(world);
    return { delivered, route: null, asked: facts.asked, met: delivered };
  },
};

// Authored turn feedback from objective facts only: the observed result, any
// execution problem, and one optional next experiment. It never claims what
// the model understood or why it chose a cube (docs/plan/LESSONS.md).
const REFLECT = "Two cubes were in the room. Did your instruction or clarification reply identify which cube? " +
  "If you already named the intended cube, a clear instruction can still produce an incorrect result.";

export function turnFeedback(s: Attempt): Feedback | null {
  const o = s.outcome;
  if (o === null) return null;
  if (o.kind !== "executed") return outcomeFeedback(s, o);
  const w = s.world, onDock = w.cubes.find(c => c.cell !== null && w.docks.some(d => sameCell(d.cell, c.cell!)));
  if (objectiveComplete(w)) return { result: "Red cube A is on Dock 1. Goal met.", problem: null, next: null };
  const problem = executionProblem(s, o);
  // Cubes can only be put down on docks, and there is one dock.
  if (onDock?.id === "cube-b") return { result: "Blue cube B is on Dock 1. The goal needs Red cube A there.", problem,
    next: `Blue cube B now fills the only dock, so the goal can't be reached from here. Reset to try again. ${REFLECT}` };
  if (w.held === "cube-b") return { result: "The robot is holding Blue cube B. The goal needs Red cube A on Dock 1.", problem,
    next: `The robot can only put Blue cube B down on Dock 1, so the goal can't be reached from here. Reset to try again. ${REFLECT}` };
  return progressFeedback(s, problem, "Dock 1");
}

export const firstRoom: Lesson = { info: FIRST_LESSON, evaluator: firstRoomEvaluator, feedback: s => turnFeedback(s) };
