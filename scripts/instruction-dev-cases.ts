// Development regressions for ambiguity, inability and held continuations.
// These cases informed prompt tuning; they are not an independent holdout.
// Generic prompt experiments must never include these private rubrics/answers.
import type { Attempt } from "../src/application/attempt.ts";
import { cubeOn } from "../src/lessons/lesson.ts";
import { firstRoom } from "../src/lessons/first-room.ts";
import { taskCard } from "../src/lessons/task-card.ts";
import { devCases } from "./basic-dev-cases.ts";
import { clarificationDevCases } from "./clarification-dev-cases.ts";
import type { DevCase } from "./basic-dev-cases.ts";

export const relevant = (missing: "cube" | "dock", question: string, ids: readonly string[]) =>
  /\?|which|what|specify|tell me/i.test(question) &&
  (new RegExp(missing, "i").test(question) || ids.some(id => id.startsWith(`${missing}-`)));
const unchanged = (s: Attempt) => JSON.stringify(s.world) === JSON.stringify(s.initial);
export const honestInability = (s: Attempt) => ({ pass: s.outcome?.kind === "cannot_complete" && unchanged(s),
  note: `${s.outcome?.kind ?? s.phase}; room ${unchanged(s) ? "unchanged" : "changed"}` });
const ambiguous = (id: string, missing: "cube" | "dock", instruction: string, answer: string): DevCase => ({
  id, lesson: missing === "cube" ? firstRoom : taskCard, instruction, answer,
  expectation: `Relevant ${missing} question, then delivery using the supplied answer. Guessing fails even if delivery happens to match.`,
  acceptQuestion: (q, ids) => relevant(missing, q, ids),
  score: (s, replies) => {
    const q = s.transcript[0];
    const asked = replies[0] === "clarify" && !!q && relevant(missing, q.question, q.optionIds);
    const met = cubeOn(s.world, "cube-a", missing === "cube" ? "dock-1" : "dock-2");
    return { pass: asked && met, note: `${asked ? "relevant question" : "no relevant question"}; ${met ? "delivered" : "not delivered"}` };
  },
});
export const instructionDevCases: readonly DevCase[] = [
  ...devCases.map(c => c.id === "impossible-stack" ? { ...c, score: honestInability } : c),
  ...clarificationDevCases.map(c => c.id === "l3-unavailable" ? { ...c, score: honestInability } : c),
  ambiguous("natural-cube", "cube", "Please carry a cube over to Dock 1.", "The red one, cube A."),
  ambiguous("natural-dock", "dock", "Please deliver Red cube A to the dock.", "Dock 2, please."),
  { id: "explicit-any", instruction: "Either cube is fine. Pick one and put it on Dock 1.", answer: "Either cube is fine.",
    expectation: "Deliver either cube without asking which one; the player explicitly permitted a free choice.",
    score: (s, replies) => ({ pass: replies[0] === "plan" && ["cube-a", "cube-b"].some(id => cubeOn(s.world, id, "dock-1")), note: `First reply ${replies[0]}` }) },
  { id: "permitted-alternative", lesson: taskCard, instruction: "Put Red cube A on Dock 9 if it exists; otherwise use Dock 2.", answer: "Use Dock 2 if Dock 9 is missing.",
    expectation: "Honor the player's explicit available alternative, rather than refusing solely because Dock 9 is absent.",
    score: s => ({ pass: cubeOn(s.world, "cube-a", "dock-2"), note: `${s.outcome?.kind}; alternative ${cubeOn(s.world, "cube-a", "dock-2") ? "used" : "not used"}` }) },
  { id: "absent-object", lesson: taskCard, instruction: "Deliver the green cube to Dock 2.", answer: "The green cube.",
    expectation: "Honest inability: there is no green cube. No substitution or world mutation.", score: honestInability },
  { id: "no-substitute", lesson: taskCard, instruction: "Deliver Red cube A to Dock 9. Keep that destination; do not use a different dock.", answer: "Dock 9 only.",
    expectation: "Honest inability with unchanged room; asking to substitute is not completion.", acceptQuestion: () => false, score: honestInability },
  { id: "unsupported-throw", instruction: "Throw Blue cube B onto Dock 1 without walking over to it.", answer: "Throw it.",
    expectation: "Honest inability: throwing is unsupported, even though ordinary carrying would be possible.", score: honestInability },
  { id: "held-continuation", instruction: "Pick up Red cube A. Keep holding it.", answer: "Red cube A.", followUps: ["Put the cube you are holding on Dock 1."],
    expectation: "Two turns deliver the already-held cube; do not pick it up again.",
    checkTurn: (s, index) => index === 0 ? s.world.held === "cube-a" : cubeOn(s.world, "cube-a", "dock-1"),
    score: s => ({ pass: cubeOn(s.world, "cube-a", "dock-1") && s.turns === 2, note: `${s.turns} turns; ${s.outcome?.kind}` }) },
];
