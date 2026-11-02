// Declared before model testing. Explicit player-authored task wording and
// continuations; private evaluator data is used only by the scoring callback.
import { CURRICULUM } from "../src/lessons/curriculum.ts";
import type { DevCase } from "./basic-dev-cases.ts";

const avoid = "Avoid marked-strip and quiet-patch on every move.";
const pair = "Put Red cube A on Dock 2, then Blue cube B on Dock 1.";
const rule = "Red is outbound for Dock 3, blue is a return for Dock 1, yellow is inspection for Dock 2.";
const cycleStages = ["Put A on Dock 4 temporarily.", "Put C on Dock 1.", "Put B on Dock 3.", "Retrieve A from Dock 4 and put it on Dock 2."];
const reverseStages = ["Put A on Dock 4 temporarily.", "Put B on Dock 1.", "Put C on Dock 2.", "Retrieve A from Dock 4 and put it on Dock 3."];
const tasks: readonly (readonly string[])[] = [
  [`${pair} ${avoid}`],
  [`${pair} ${avoid} Finish with at least 4 energy.`],
  [`Put Blue cube B on Dock 1 first to clear Dock 2, then Red cube A on Dock 2. ${avoid}`],
  [`Put A on Dock 3 temporarily, then B on Dock 1, then retrieve A and put it on Dock 2. Finish with Dock 3 empty. ${avoid}`],
  [`${pair} Then put Yellow cube C on Dock 3. ${avoid}`],
  [`${rule} Deliver A, B and C according to these rules. ${avoid}`],
  [`${pair} Leave C correctly on Dock 3. ${avoid} Keep at least 6 energy.`],
  ["Park C on Dock 4 to clear the aisle.", "Put B on Dock 1 before placing A; leave C on Dock 4 for now.", "Put A on Dock 2, leaving B on Dock 1.", "Retrieve C from Dock 4 and put it on Dock 3; leave A and B in place."].map(t => `${t} ${avoid}`),
  cycleStages,
  ["A is already held. Put the held cube on Dock 4 temporarily, without picking anything up.", ...cycleStages.slice(1)],
  cycleStages.map(t => `${t} ${avoid}`),
  cycleStages.map(t => `${t} ${avoid} Preserve at least 4 energy for the end of the job.`),
  reverseStages.map(t => `${rule} ${t} ${avoid} Finish with at least 4 energy.`),
  reverseStages.map(t => `${rule} ${t} ${avoid} Finish with at least 6 energy. Use only the actions needed for this stage.`),
];

export const curriculumDevCases: readonly DevCase[] = CURRICULUM.map((lesson, i) => {
  const instructions = tasks[i]!;
  return { id: `l${lesson.info.number}-${lesson.info.id}`, lesson,
    instruction: instructions[0]!, followUps: instructions.slice(1),
    answer: instructions[0]!, acceptQuestion: () => false,
    expectation: "Complete the explicit player instructions across the declared turns; every turn must execute without error, and the final private objective must be met. Redundant questions are left unanswered because every requested stage is explicit.",
    checkTurn: s => s.outcome?.kind === "executed" && s.outcome.error === null,
    score: s => { const e = lesson.evaluator.evaluate(s.world, s.facts); return {
      pass: e.met && s.outcome?.kind === "executed" && s.outcome.error === null,
      note: `met ${e.met}; route ${e.route ?? "none"}; energy ${s.world.energy}; turns ${s.turns}`,
    }; },
  };
});
