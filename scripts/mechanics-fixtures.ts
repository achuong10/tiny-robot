// Authored simulator verification, not model output or an automatic player.
import { authoredDelivery } from "../src/lessons/advanced.ts";
import { MECHANICS_LESSONS } from "../src/lessons/mechanics.ts";
const moves: readonly (readonly (readonly [string, string])[])[] = [
  [["b", "3"], ["a", "1"]],
  [["b", "3"], ["a", "1"], ["c", "2"]],
  [["b", "3"], ["a", "1"], ["c", "4"], ["b", "5"], ["c", "3"], ["b", "2"]],
  [["c", "4"], ["a", "1"], ["c", "2"]],
  [["c", "4"], ["a", "1"], ["c", "2"]],
  [["a", "4"], ["a", "5"], ["a", "1"], ["c", "2"]],
  [["b", "3"], ["c", "4"], ["a", "5"], ["a", "1"]],
  [["b", "3"], ["c", "4"], ["a", "5"], ["a", "1"]],
  [["c", "5"], ["b", "6"], ["c", "3"], ["b", "4"], ["a", "7"], ["a", "1"]],
  [["c", "5"], ["b", "6"], ["c", "3"], ["b", "4"], ["a", "7"], ["a", "1"]],
];
export const mechanicsFixtures = MECHANICS_LESSONS.map((lesson, i) => ({ lesson,
  stages: moves[i]!.map(([cube, dock]) => authoredDelivery(`cube-${cube}`, `dock-${dock}`, Object.keys(lesson.info.create().zones))) }));
