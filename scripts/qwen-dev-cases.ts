// October 29 Qwen completion development. v2 and v3 are retired for this
// effort: their retained failures informed tuning. Never fresh qualification.
import { p5DevCases } from "./p5-dev-cases.ts";
import { qualificationCasesV2 } from "./qualification-cases-v2.ts";
import { qualificationCasesV3 } from "./qualification-cases-v3.ts";
import type { QualificationCase } from "./qualification-cases.ts";
import type { DevCase } from "./p1-dev-cases.ts";

const retiredClears = (version: string, cases: readonly QualificationCase[]): readonly DevCase[] =>
  cases.filter(c => c.category === "clear").map(c => ({
    id: `retired-${version}-${c.id}`, lesson: c.lesson, instruction: c.instruction, answer: c.answer,
    expectation: `Retired ${version} development case: ${c.rubric}`,
    score: s => ({ pass: c.lesson.evaluator.evaluate(s.world, s.facts).met &&
      (c.id !== "clear-l1-b" || JSON.stringify(s.world.cubes.find(x => x.id === "cube-b")) ===
        JSON.stringify(s.initial.cubes.find(x => x.id === "cube-b"))), note: s.outcome?.kind ?? s.phase }),
  }));

export const qwenDevCases: readonly DevCase[] = [
  ...p5DevCases.map((c): DevCase => c.id !== "l2-two-turn" ? c : {
    ...c,
    checkTurn: (s, index) => index !== 0 || (s.world.held === "cube-a" &&
      s.world.docks.some(d => d.id === "dock-1" &&
        Math.abs(s.world.robot.x - d.cell.x) + Math.abs(s.world.robot.y - d.cell.y) === 1)),
  }),
  ...retiredClears("v2", qualificationCasesV2),
  ...retiredClears("v3", qualificationCasesV3),
];
