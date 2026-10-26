import type { Attempt } from "../application/attempt.ts";
import type { Action, World } from "../domain/world.ts";
import { sameCell } from "../domain/world.ts";

// Lesson 1 as shown to the player. The goal text is player-facing only; the
// model request is built from observe(world) and never sees it.
export const FIRST_LESSON = {
  id: "first-room", version: 1, number: 1, title: "Be specific",
  goal: "Put Red cube A on Dock 1.", suggestion: "Bring the cube to the dock.",
} as const;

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
// Scripted delivery of one cube to Dock 1; not model output.
export const scriptedDelivery = (cubeId: string): readonly Action[] => [
  { kind: "move_to", targetId: cubeId, avoidZoneIds: [] },
  { kind: "pick_up", objectId: cubeId },
  { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] },
  { kind: "place", destinationId: "dock-1" },
];
export const deliveryFixture: readonly Action[] = scriptedDelivery("cube-a");
export function objectiveComplete(world: World): boolean {
  const cube = world.cubes.find(c => c.id === "cube-a");
  const dock = world.docks.find(d => d.id === "dock-1");
  return cube?.cell != null && dock !== undefined && sameCell(cube.cell, dock.cell);
}

// Authored turn feedback from objective facts only: the observed result, any
// execution problem, and one optional next experiment. It never claims what
// the model understood or why it chose a cube (docs/plan/LESSONS.md).
export type Feedback = Readonly<{ result: string; problem: string | null; next: string | null }>;
const REFLECT = "Two cubes were in the room. Did your instruction or clarification reply identify which cube? " +
  "If you already named the intended cube, a clear instruction can still produce an incorrect result.";

export function turnFeedback(s: Attempt): Feedback | null {
  const o = s.outcome;
  if (o === null) return null;
  const w = s.world, onDock = w.cubes.find(c => c.cell !== null && w.docks.some(d => sameCell(d.cell, c.cell!)));
  switch (o.kind) {
    case "executed": {
      if (objectiveComplete(w)) return { result: "Red cube A is on Dock 1. Goal met.", problem: null, next: null };
      const problem = o.error === null ? s.cursor === 0 ? "The plan made no changes to the room." : null
        : s.cursor === 0 ? `The plan could not start: ${o.error}` : `The plan stopped early: ${o.error}`;
      // Cubes can only be put down on docks, and there is one dock.
      if (onDock?.id === "cube-b") return { result: "Blue cube B is on Dock 1. The goal needs Red cube A there.", problem,
        next: `Blue cube B now fills the only dock, so the goal can't be reached from here. Reset to try again. ${REFLECT}` };
      if (w.held === "cube-b") return { result: "The robot is holding Blue cube B. The goal needs Red cube A on Dock 1.", problem,
        next: `The robot can only put Blue cube B down on Dock 1, so the goal can't be reached from here. Reset to try again. ${REFLECT}` };
      if (w.energy < 1) return { result: "The robot is out of energy. Red cube A is not on Dock 1.", problem, next: "Reset to try again." };
      return { result: w.held === "cube-a" ? "The robot is holding Red cube A. It is not on Dock 1 yet." : "Red cube A is not on Dock 1 yet.",
        problem, next: s.cursor === 0 && o.error === null
          ? "Moves stop beside a cube or dock. A carried cube stays held until it is placed on a dock."
          : "Your next instruction continues from here." };
    }
    case "cannot_complete":
      return { result: `The robot replied that it cannot do this: “${o.reason}”`, problem: null, next: "Nothing in the room changed. Try rewording, or Reset." };
    case "invalid_reply":
      return { result: "The model returned an unusable reply. Nothing in the room changed.", problem: o.error, next: "Run again, or reword the instruction." };
    case "clarification_limit":
      return { result: "The robot asked three questions without proposing a plan.", problem: null, next: "Revise the instruction and run again, or Reset." };
    case "runtime_error":
      return { result: "The model stopped with an error. Nothing in the room changed.", problem: o.message, next: "Run again. If it keeps failing, reload the model." };
    case "stopped":
      if (o.by === "timeout") return { result: "No reply within 60 seconds. Nothing in the room changed.", problem: null, next: "Run again, or try a shorter instruction." };
      return s.cursor > 0
        ? { result: "Stopped. Steps already taken stay in the room.", problem: null, next: "Your next instruction continues from here." }
        : { result: "Stopped before the robot acted. Nothing in the room changed.", problem: null, next: null };
  }
}

