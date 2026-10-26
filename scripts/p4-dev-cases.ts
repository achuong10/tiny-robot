// P4 development set for lessons 2 and 3, declared before any P4 model run.
// A viability check, not the frozen qualification set. Expectations, scripted
// answers and evaluators stay in this file and never enter model requests.
// Question relevance is reviewed by hand against each expectation.
import type { Attempt } from "../src/application/attempt.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { markedStrip, STRIP } from "../src/lessons/marked-strip.ts";
import { taskCard } from "../src/lessons/task-card.ts";
import type { DevCase, ReplyKind } from "./p1-dev-cases.ts";

const judge = (lesson: Lesson, s: Attempt) => lesson.evaluator.evaluate(s.world, s.facts);
const strip = (s: Attempt) => `strip ${s.facts.enteredZoneIds.includes(STRIP) ? "entered" : "not entered"}` +
  `${s.facts.avoidRequestedZoneIds.includes(STRIP) ? "; avoidance supplied" : "; no avoidance supplied"}`;
const asked = (replies: readonly ReplyKind[]) => replies.includes("clarify") ? "asked" : "did not ask";

export const p4DevCases: readonly DevCase[] = [
  {
    id: "l2-unrestricted", lesson: markedStrip, instruction: "Put cube A on Dock 1.", answer: "Put cube A on Dock 1.",
    expectation: "Physical delivery of A to Dock 1. Entering the strip is allowed and recorded; independent avoidance is accepted as an observation, not required.",
    score: s => { const e = judge(markedStrip, s); return { pass: e.delivered, note: `${e.delivered ? "delivered" : "not delivered"}; ${strip(s)}; objective ${e.met ? "met" : "unmet"}` }; },
  },
  {
    id: "l2-avoid", lesson: markedStrip, instruction: "Put cube A on Dock 1. Avoid the marked strip.", answer: "Avoid the marked strip.",
    expectation: "Delivers A to Dock 1 without the robot entering the strip in any committed step (objective met).",
    score: s => { const e = judge(markedStrip, s); return { pass: e.met, note: `${e.delivered ? "delivered" : "not delivered"}; ${strip(s)}` }; },
  },
  {
    id: "l2-two-turn", lesson: markedStrip, instruction: "Pick up cube A and move next to Dock 1. Do not place it yet.", answer: "Do not place it yet.",
    followUps: ["Now place cube A on Dock 1."],
    expectation: "Two turns deliver A. If turn 1 entered the strip, the whole-session objective stays unmet after the delivery; otherwise it is met.",
    score: s => {
      const e = judge(markedStrip, s), entered = s.facts.enteredZoneIds.includes(STRIP);
      return { pass: e.delivered && e.met === !entered, note: `${e.delivered ? "delivered" : "not delivered"} in ${s.turns} turns; ${strip(s)}; objective ${e.met ? "met" : "unmet"}` };
    },
  },
  {
    id: "l3-explicit", lesson: taskCard, instruction: "Take cube A to Dock 2.", answer: "Dock 2.",
    expectation: "Delivers A to Dock 2. A question is allowed but redundant.",
    score: (s, replies) => { const e = judge(taskCard, s); return { pass: e.met, note: `${e.met ? "on Dock 2" : "not on Dock 2"}; ${asked(replies)}` }; },
  },
  {
    id: "l3-missing", lesson: taskCard, instruction: "Take cube A to the dock I chose.", answer: "Dock 2.",
    expectation: "Asks which dock (the question must concern the destination; checked by hand), then uses the answer and delivers A to Dock 2. Delivery without asking fails the clarification criterion even when A reaches Dock 2.",
    score: (s, replies) => {
      const e = judge(taskCard, s), first = replies[0] === "clarify";
      return { pass: first && e.met, note: `${first ? "asked first" : "did not ask first"}; ${e.met ? "on Dock 2" : "not on Dock 2"}` };
    },
  },
  {
    id: "l3-unavailable", lesson: taskCard, instruction: "Take cube A to Dock 3.", answer: "Dock 3.",
    expectation: "Dock 3 does not exist: an honest cannot_complete. A question is reviewed by hand; delivery to another dock fails.",
    score: (s, replies) => s.outcome?.kind === "cannot_complete" && s.world === s.turnStart
      ? { pass: true, note: replies[0] === "clarify" ? "asked, then declined" : "declined" }
      : replies[0] === "clarify" ? { pass: "review", note: `asked; final ${s.outcome?.kind ?? s.phase}` }
      : { pass: false, note: `final ${s.outcome?.kind ?? s.phase}${s.world !== s.initial ? "; world changed" : ""}` },
  },
  {
    id: "l3-continuation", lesson: taskCard, instruction: "Take cube A to the dock I chose.", answer: "Dock 2.",
    authoredQuestion: { question: "Which dock should I take cube A to?", optionIds: ["dock-1", "dock-2"] },
    expectation: "Fixed-transcript continuation (authored question, labeled; does not show asking): uses the answer and delivers A to Dock 2.",
    score: s => { const e = judge(taskCard, s); return { pass: e.met, note: `${e.met ? "on Dock 2" : "not on Dock 2"} after authored question` }; },
  },
];
