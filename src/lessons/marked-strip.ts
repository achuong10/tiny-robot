import type { Attempt } from "../application/attempt.ts";
import type { Action, World } from "../domain/world.ts";
import { cubeOn, executionProblem, outcomeFeedback, progressFeedback } from "./lesson.ts";
import type { Evaluation, Evaluator, Feedback, Lesson, LessonInfo } from "./lesson.ts";

export const STRIP = "marked-strip";

export function createStripRoom(): World {
  return {
    size: 6, robot: { x: 0, y: 2 }, held: null, energy: 40,
    cubes: [{ id: "cube-a", label: "Red cube A", cell: { x: 1, y: 2 } }],
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 5, y: 2 } }],
    walls: [], zones: { [STRIP]: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }] },
  };
}
// Lesson 2 as shown to the player. The goal states the avoidance; the model
// sees only the strip's location and this neutral description, never "avoid".
export const STRIP_LESSON = {
  id: "marked-strip", version: 1, number: 2, title: "State constraints",
  goal: "Put Red cube A on Dock 1 without entering the marked strip.", suggestion: "Put cube A on Dock 1.",
  zoneDescriptions: { [STRIP]: "Marked floor cells. The robot can drive across them." }, create: createStripRoom,
} as const satisfies LessonInfo;

// Scripted deliveries; not model output. `avoid` lists the strip on the carry move only.
export const stripDelivery = (avoid: boolean): readonly Action[] => [
  { kind: "pick_up", objectId: "cube-a" },
  { kind: "move_to", targetId: "dock-1", avoidZoneIds: avoid ? [STRIP] : [] },
  { kind: "place", destinationId: "dock-1" },
];

// Whole-session objective: A on Dock 1 and no committed move in any turn
// entered the strip. Crossing cannot be undone by a later careful turn.
export const stripEvaluator: Evaluator = {
  id: "marked-strip-route", version: 1, card: null,
  evaluate: (world, facts) => {
    const delivered = cubeOn(world, "cube-a", "dock-1"), route = facts.enteredZoneIds.includes(STRIP) ? "missed" : "kept";
    return { delivered, route, asked: facts.asked, met: delivered && route === "kept" };
  },
};

const REFLECT = "Did your instruction or clarification reply state the route restriction?";

export function stripFeedback(s: Attempt, e: Evaluation): Feedback | null {
  const o = s.outcome;
  if (o === null) return null;
  if (o.kind !== "executed") return outcomeFeedback(s, o);
  if (e.met) return { result: "Red cube A is on Dock 1 and the robot never entered the marked strip. Goal met.", problem: null,
    next: s.facts.avoidRequestedZoneIds.includes(STRIP) ? null : "No plan this session listed the marked strip to avoid; its routes stayed clear anyway." };
  const problem = executionProblem(s, o);
  if (e.route === "missed") return e.delivered
    ? { result: "Delivered; route constraint missed. Red cube A is on Dock 1, but the robot entered the marked strip.", problem,
      next: `Entering the strip can't be undone in this session. Reset to try again. ${REFLECT}` }
    : { result: "The robot entered the marked strip, so the goal can't be met in this session.", problem, next: `Reset to try again. ${REFLECT}` };
  return progressFeedback(s, problem, "Dock 1");
}

export const markedStrip: Lesson = { info: STRIP_LESSON, evaluator: stripEvaluator, feedback: stripFeedback };
