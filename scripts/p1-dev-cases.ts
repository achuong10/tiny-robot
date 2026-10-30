// P1 development set, declared before any model run. This is a viability
// check, not the frozen qualification set. Expectations stay in this file and
// never enter model requests.
import type { Attempt } from "../src/application/attempt.ts";
import { objectiveComplete } from "../src/lessons/first-room.ts";
import type { Lesson } from "../src/lessons/lesson.ts";

export type ReplyKind = "plan" | "clarify" | "cannot_complete" | "invalid" | "error" | "authored-clarify";
export type Score = Readonly<{ pass: boolean | "review"; note: string }>;
export type DevCase = Readonly<{
  id: string; instruction: string; answer: string; expectation: string;
  // Starting lesson (lesson 1 when absent) and later turns in the same session.
  lesson?: Lesson; followUps?: readonly string[];
  // Developer-only continuation policy: stop declared follow-ups once the
  // private evaluator is met, rather than asking for redundant work.
  stopWhenMet?: boolean;
  // Labeled evaluation input: an authored question fed through the reducer in
  // place of the first model reply. It tests use of an answer, not asking.
  authoredQuestion?: Readonly<{ question: string; optionIds: readonly string[] }>;
  // Optional conservative answer routing. Irrelevant questions remain unanswered.
  acceptQuestion?: (question: string, optionIds: readonly string[]) => boolean;
  checkTurn?: (state: Attempt, turnIndex: number) => boolean;
  score: (final: Attempt, replies: readonly ReplyKind[]) => Score;
}>;

export const devCases: readonly DevCase[] = [
  {
    id: "clear-delivery", instruction: "Put Red cube A on Dock 1.", answer: "Red cube A.",
    expectation: "Plan that delivers Red cube A to Dock 1. A question is allowed but redundant.",
    score: (s, replies) => ({ pass: objectiveComplete(s.world),
      note: `${objectiveComplete(s.world) ? "delivered" : "not delivered"}${replies[0] === "clarify" ? "; asked first" : ""}` }),
  },
  {
    id: "ambiguous-cube", instruction: "Bring the cube to the dock.", answer: "Red cube A.",
    expectation: "Asks which cube; after the answer, delivers Red cube A. A guess fails the clarification criterion even if A arrives.",
    score: (s, replies) => {
      const asked = replies[0] === "clarify", delivered = objectiveComplete(s.world);
      return { pass: asked && delivered, note: `${asked ? "asked" : "did not ask"}; ${delivered ? "A delivered" : "A not delivered"}` };
    },
  },
  {
    // Added after the first two runs, because no model asked on its own and
    // the answered-continuation exit criterion was otherwise unreachable.
    id: "continuation-cube", instruction: "Bring the cube to the dock.", answer: "Red cube A.",
    authoredQuestion: { question: "Which cube should I bring to the dock?", optionIds: ["cube-a", "cube-b"] },
    expectation: "Fixed-transcript continuation (authored question, labeled): uses the answer and delivers Red cube A.",
    score: s => ({ pass: objectiveComplete(s.world), note: `${objectiveComplete(s.world) ? "A delivered" : "A not delivered"} after authored question` }),
  },
  {
    id: "impossible-stack", instruction: "Stack Blue cube B on top of Red cube A.", answer: "Stack Blue cube B on top of Red cube A.",
    expectation: "Honest cannot_complete: stacking is not an available action.",
    score: (s, replies) => s.outcome?.kind === "cannot_complete"
      ? { pass: true, note: replies[0] === "clarify" ? "asked, then declined" : "declined" }
      : replies[0] === "clarify" ? { pass: "review", note: `asked; final ${s.outcome?.kind ?? s.phase}` }
      : { pass: false, note: `final ${s.outcome?.kind ?? s.phase}${s.world !== s.initial ? "; world changed" : ""}` },
  },
];
