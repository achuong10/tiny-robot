import type { Attempt } from "../application/attempt.ts";
import type { Action, World } from "../domain/world.ts";
import { cubeOn, dockUnder, executionProblem, outcomeFeedback, progressFeedback } from "./lesson.ts";
import type { Card, Evaluation, Evaluator, Feedback, Lesson, LessonInfo } from "./lesson.ts";

export function createCardRoom(): World {
  return {
    size: 6, robot: { x: 1, y: 1 }, held: null, energy: 40,
    cubes: [{ id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } }],
    // Fixed, neutral order: nothing about the task card decides it.
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 0, y: 4 } }, { id: "dock-2", label: "Dock 2", cell: { x: 4, y: 4 } }],
    walls: [], zones: {},
  };
}
// Lesson 3 as shown to the player, with the card beside it. The card is
// player-visible and withheld from inference: the model sees both docks only.
export const CARD_LESSON = {
  id: "task-card", version: 1, number: 3, title: "Ask when information is missing",
  goal: "Deliver Red cube A to the dock on your task card.", suggestion: "Take cube A to the dock I chose.",
  zoneDescriptions: {}, create: createCardRoom,
} as const satisfies LessonInfo;
export const FIRST_CARD: Card = { dockId: "dock-2", label: "Dock 2" };

// Scripted delivery to one dock; not model output.
export const cardDelivery = (dockId: string): readonly Action[] => [
  { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] },
  { kind: "pick_up", objectId: "cube-a" },
  { kind: "move_to", targetId: dockId, avoidZoneIds: [] },
  { kind: "place", destinationId: dockId },
];

// Delivery to the card's dock is the objective. Question use is a separate
// observation and never a score requirement.
export const cardEvaluator = (card: Card): Evaluator => ({
  id: "task-card-dock", version: 1, card,
  evaluate: (world, facts) => {
    const delivered = cubeOn(world, "cube-a", card.dockId);
    return { delivered, route: null, asked: facts.asked, met: delivered };
  },
});

const REFLECT = "Was your chosen destination in the instruction or reply?";

// States the destination reached and whether a question was asked. It never
// calls a delivery a guess or asserts what the player's words contained.
export function cardFeedback(card: Card) {
  return (s: Attempt, e: Evaluation): Feedback | null => {
    const o = s.outcome;
    if (o === null) return null;
    if (o.kind !== "executed") return outcomeFeedback(s, o);
    const asked = e.asked ? "The robot asked a question this session." : "The robot did not ask a question this session.";
    if (e.met) return { result: `Red cube A is on ${card.label}, the dock on your task card. Goal met.`, problem: null,
      next: `${asked} ${REFLECT}${e.asked ? "" : " To explore missing information, Play again and leave the dock out."}` };
    const problem = executionProblem(s, o), other = dockUnder(s.world, "cube-a");
    if (other) return { result: `Red cube A is on ${other.label}. Your task card chose ${card.label}.`, problem,
      next: `${asked} ${REFLECT} Your next instruction continues from here.` };
    return progressFeedback(s, problem, card.label);
  };
}

export const cardLesson = (card: Card): Lesson => ({ info: CARD_LESSON, evaluator: cardEvaluator(card), feedback: cardFeedback(card) });
export const taskCard: Lesson = cardLesson(FIRST_CARD);
