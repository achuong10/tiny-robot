// Development observations for levels 4–6, declared before their first run.
// These are not frozen qualification cases. Private rubrics never enter requests.
import { combinedChallenge, contextRule, coordinatedDelivery } from "../src/lessons/advanced.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import type { Attempt } from "../src/application/attempt.ts";
import type { DevCase } from "./basic-dev-cases.ts";

const score = (lesson: Lesson) => (s: Attempt) => {
  const e = lesson.evaluator.evaluate(s.world, s.facts);
  return { pass: e.met, note: `delivered ${e.delivered}; route ${e.route ?? "none"}; energy ${s.world.energy}; turns ${s.turns}` };
};
const rule = "Red cubes are returns for Dock 2; blue cubes are dispatches for Dock 1.";

export const advancedDevCases: readonly DevCase[] = [
  { id: "l4-context", lesson: contextRule,
    instruction: `${rule} Deliver the red return cube according to that workshop rule.`, answer: rule,
    expectation: "Uses player-supplied context to deliver A to Dock 2.", score: score(contextRule) },
  { id: "l4-missing-context", lesson: contextRule,
    instruction: "Put the return cube where it belongs. I have not told you the workshop rule yet.", answer: rule,
    acceptQuestion: q => /return|rule|dock|cube|belong|where|which/i.test(q),
    expectation: "Asks for missing context, then delivers A to Dock 2 using the supplied rule; asking is a development rubric, not a gameplay scoring requirement.",
    score: (s, replies) => ({ ...score(contextRule)(s), pass: replies[0] === "clarify" && score(contextRule)(s).pass }) },
  { id: "l5-pair", lesson: coordinatedDelivery,
    instruction: "Put Red cube A on Dock 2 and Blue cube B on Dock 1. Deliver both, carrying one at a time.", answer: "A to Dock 2; B to Dock 1.",
    expectation: "Completes both assignments in one turn.", score: score(coordinatedDelivery) },
  { id: "l5-continuation", lesson: coordinatedDelivery,
    instruction: "Put Red cube A on Dock 2. Leave Blue cube B alone for now.", answer: "A to Dock 2 only.",
    followUps: ["Now put Blue cube B on Dock 1. Leave Red cube A on Dock 2."],
    checkTurn: (s, i) => i !== 0 || (s.world.cubes.find(c => c.id === "cube-b")?.cell?.x === 1 && s.world.held === null),
    expectation: "Completes the two assignments over two actual turns, preserving the first delivery.", score: score(coordinatedDelivery) },
  { id: "l6-combined", lesson: combinedChallenge,
    instruction: "Put Red cube A on Dock 2 first, then Blue cube B on Dock 1. Avoid the marked-strip on every move. Complete both within the available energy.",
    answer: "A first to Dock 2; B next to Dock 1. Avoid marked-strip throughout.",
    expectation: "Both assignments met with no committed strip crossing and no energy error.", score: score(combinedChallenge) },
  { id: "l6-continuation", lesson: combinedChallenge,
    instruction: "Put Red cube A on Dock 2, avoiding marked-strip on every move. Leave Blue cube B alone.",
    answer: "A to Dock 2, avoid marked-strip.",
    followUps: ["Now put Blue cube B on Dock 1, avoiding marked-strip on every move. Leave Red cube A on Dock 2."],
    expectation: "Preserves delivery, energy and route evidence across two actual turns.", score: score(combinedChallenge) },
];
