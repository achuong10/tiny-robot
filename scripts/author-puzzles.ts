// Explicit developer authoring command. Freeze resource budgets and arrow
// tiles from independently authored solution witnesses. No solver ships.
import { writeFileSync } from "node:fs";
import { applyAction } from "../src/domain/world.ts";
import type { Direction, Lane, World } from "../src/domain/world.ts";
import { PUZZLE_ROWS } from "../src/lessons/puzzle-catalog.ts";
import { buildPuzzleRoom } from "../src/lessons/puzzle-layouts.ts";
import { puzzleReserve } from "../src/lessons/puzzles.ts";
import { authoredDelivery } from "../src/lessons/advanced.ts";
import { puzzleWitness } from "./puzzle-fixtures.ts";

const tuning: { energy: number; lanes?: readonly Lane[] }[] = [];
let failed = false;
for (const [i, row] of PUZZLE_ROWS.entries()) {
  const initial = buildPuzzleRoom(row, 1000), visits = new Map<string, { lane: Lane; entries: Set<Direction> }>();
  let w: World = initial, needed = 0;
  const stages = puzzleWitness(row);
  for (const [letter, dock] of stages) {
    const actions = authoredDelivery(`cube-${letter}`, `dock-${dock}`, row.avoid ? ["quiet-patch"] : []);
    for (const action of actions) {
      const result = applyAction(w, action);
      if (result.error) { console.error(i + 31, row.id, letter, dock, action.kind, result.error); failed = true; break; }
      let before = w;
      for (const f of result.frames) {
        const moved = before.robot.x !== f.world.robot.x || before.robot.y !== f.world.robot.y;
        const cost = moved ? before.cubes.find(c => c.id === before.held)?.moveCost ?? 1 : 1;
        needed = Math.max(needed, 1000 - before.energy + cost);
        if (moved) {
          const direction: Direction = f.world.robot.x > before.robot.x ? "east" : f.world.robot.x < before.robot.x ? "west" : f.world.robot.y > before.robot.y ? "south" : "north";
          const key = `${f.world.robot.x},${f.world.robot.y}`, existing = visits.get(key);
          if (existing) existing.entries.add(direction);
          else visits.set(key, { lane: { cell: f.world.robot, direction }, entries: new Set([direction]) });
        }
        before = f.world;
      }
      w = result.world;
    }
    if (failed) break;
  }
  if (failed) break;
  const reserve = puzzleReserve(i + 31);
  const energy = Math.max(1, needed, 1000 - w.energy + reserve) + Math.floor((69 - i) / 5);
  const candidates = [...visits.values()].filter(v => v.entries.size === 1 && !initial.docks.some(d => d.cell.x === v.lane.cell.x && d.cell.y === v.lane.cell.y) &&
    !initial.gates?.some(g => g.cell.x === v.lane.cell.x && g.cell.y === v.lane.cell.y) &&
    !initial.cubes.some(c => c.cell?.x === v.lane.cell.x && c.cell.y === v.lane.cell.y));
  const lanes = candidates.sort((a, b) => ((a.lane.cell.x * 17 + a.lane.cell.y * 11 + row.variant * 7) % 31) -
    ((b.lane.cell.x * 17 + b.lane.cell.y * 11 + row.variant * 7) % 31)).slice(0, Math.min(candidates.length, 2 + Math.floor(i / 15))).map(v => v.lane);
  if (row.traffic && !lanes.length) { console.error(row.id, "needs an authored directional path"); failed = true; break; }
  tuning.push({ energy, ...(row.traffic ? { lanes } : {}) });
  console.log(i + 31, row.pattern, `${row.size}x${row.size}`, stages.length, "stages", "budget", energy, "lanes", row.traffic ? lanes.length : 0);
}
if (failed || tuning.length !== 70) process.exitCode = 1;
else writeFileSync("src/lessons/puzzle-tuning.ts", `// Fixed authored resource budgets and directional floor tiles.\n// Regenerate only with the explicit scripts/author-puzzles.ts developer command.\nimport type { Lane } from "../domain/world.ts";\nexport type PuzzleTuning = Readonly<{ energy: number; lanes?: readonly Lane[] }>;\nexport const PUZZLE_TUNING: readonly PuzzleTuning[] = ${JSON.stringify(tuning, null, 2)};\n`, "utf8");
