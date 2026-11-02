// Follow-up experiment declared after the initial curriculum run. These
// deliberately explicit player instructions test coached feasibility, not
// independent planning. Initial failures stay in their original report.
import { CURRICULUM } from "../src/lessons/curriculum.ts";
import type { DevCase } from "./basic-dev-cases.ts";

const deliver = (cube: string, dock: number) => `This turn only: move next to cube-${cube}, pick up cube-${cube}, move next to dock-${dock}, then place the held cube on dock-${dock}. Do not move any other cube or perform later deliveries.`;
const rotate = [deliver("a", 4), deliver("c", 1), deliver("b", 3), deliver("a", 2)];
const reverse = [deliver("a", 4), deliver("b", 1), deliver("c", 2), deliver("a", 3)];
const rows: readonly (readonly [number, readonly string[]])[] = [
  [10, [deliver("a", 3), deliver("b", 1), deliver("a", 2)]],
  [14, [deliver("c", 4), deliver("b", 1), deliver("a", 2), deliver("c", 3)]],
  [15, rotate],
  [16, ["This turn only: A is already held. Move next to dock-4, then place the held cube on dock-4. Do not pick up anything or perform other deliveries.", ...rotate.slice(1)]],
  [17, rotate], [18, rotate], [19, reverse], [20, reverse],
];
export const curriculumCoachedCases: readonly DevCase[] = rows.map(([number, stages]) => {
  const lesson = CURRICULUM.find(l => l.info.number === number)!;
  const restricted = Object.keys(lesson.info.create().zones).length > 0;
  const instructions = stages.map(s => `${s}${restricted ? " Avoid marked-strip and quiet-patch on every move." : ""}`);
  return { id: `l${number}-coached`, lesson, instruction: instructions[0]!, followUps: instructions.slice(1),
    answer: instructions[0]!, acceptQuestion: () => false,
    expectation: "Actual model replies execute the explicit player-authored staging sequence without errors and meet the final private evaluator. This tests use of detailed instructions, not autonomous planning.",
    checkTurn: s => s.outcome?.kind === "executed" && s.outcome.error === null,
    score: s => { const e = lesson.evaluator.evaluate(s.world, s.facts); return {
      pass: e.met && s.outcome?.kind === "executed" && s.outcome.error === null,
      note: `coached met ${e.met}; route ${e.route ?? "none"}; energy ${s.world.energy}; turns ${s.turns}`,
    }; },
  };
});
