import type { Attempt, Outcome } from "../application/attempt.ts";
import type { SessionFacts } from "../application/facts.ts";
import { sameCell } from "../domain/world.ts";
import type { World } from "../domain/world.ts";

// Shared lesson shapes. LessonInfo is what the player and the room need;
// zone descriptions are the only lesson text that reaches the model, through
// observe(). Evaluators and feedback stay outside inference.

export type DeliveryTarget = Readonly<{ cubeId: string; dockId: string }>;
export type LessonInfo = Readonly<{
  id: string; version: number; number: number; title: string;
  goal: string; suggestion: string; zoneDescriptions: Readonly<Record<string, string>>;
  create: () => World;
  goalDeliveries?: readonly DeliveryTarget[];
  goalCubes?: readonly string[];
  puzzle?: Readonly<{ chapter: string; hints: readonly string[]; assistance: string }>;
}>;

// A private task card: shown to the player, never sent to the model.
export type Card = Readonly<{ dockId: string; label: string }>;

// Physical delivery, route constraint and question use are separate results;
// `met` is the scored objective.
export type Evaluation = Readonly<{ delivered: boolean; route: "kept" | "missed" | null; asked: boolean; met: boolean }>;
export type Evaluator = Readonly<{ id: string; version: number; card: Card | null; evaluate: (world: World, facts: SessionFacts) => Evaluation }>;

export type Feedback = Readonly<{ result: string; problem: string | null; next: string | null }>;
export type Lesson = Readonly<{ info: LessonInfo; evaluator: Evaluator; feedback: (s: Attempt, e: Evaluation) => Feedback | null }>;

export const cubeOn = (w: World, cubeId: string, dockId: string): boolean => {
  const cube = w.cubes.find(c => c.id === cubeId), dock = w.docks.find(d => d.id === dockId);
  return cube?.cell != null && dock !== undefined && sameCell(cube.cell, dock.cell);
};
export const dockUnder = (w: World, cubeId: string) => {
  const cell = w.cubes.find(c => c.id === cubeId)?.cell;
  return cell ? w.docks.find(d => sameCell(d.cell, cell)) : undefined;
};

// The execution problem of an executed turn, separate from its result.
export const executionProblem = (s: Attempt, o: Extract<Outcome, { kind: "executed" }>): string | null =>
  o.error === null ? s.cursor === 0 ? "The plan made no changes to the room." : null
    : s.cursor === 0 ? `The plan could not start: ${o.error}` : `The plan stopped early: ${o.error}`;

// Feedback for turns that did not execute a plan. These are transport and
// reply facts, the same in every lesson.
export function outcomeFeedback(s: Attempt, o: Exclude<Outcome, { kind: "executed" }>): Feedback {
  switch (o.kind) {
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

// Progress toward a carried-cube goal that is not yet met and not blocked.
export function progressFeedback(s: Attempt, problem: string | null, target: string): Feedback {
  const w = s.world, o = s.outcome;
  if (w.energy < 1) return { result: `The robot is out of energy. Red cube A is not on ${target}.`, problem, next: "Reset to try again." };
  return { result: w.held === "cube-a" ? `The robot is holding Red cube A. It is not on ${target} yet.` : `Red cube A is not on ${target} yet.`,
    problem, next: s.cursor === 0 && o?.kind === "executed" && o.error === null
      ? "Moves stop beside a cube or dock. A carried cube stays held until it is placed on a dock."
      : "Your next instruction continues from here." };
}
