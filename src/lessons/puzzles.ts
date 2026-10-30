import { cubeOn, executionProblem, outcomeFeedback } from "./lesson.ts";
import type { Lesson } from "./lesson.ts";
import { PUZZLE_CHAPTERS, PUZZLE_ROWS } from "./puzzle-catalog.ts";
import { buildPuzzleRoom, dockId, puzzleChargeDocks, puzzleMemoryGates, puzzleTargets } from "./puzzle-layouts.ts";
import { PUZZLE_TUNING } from "./puzzle-tuning.ts";

export const hintAllowance = (number: number): number => number <= 40 ? 3 : number <= 55 ? 2 : number <= 75 ? 1 : 0;
export const puzzleReserve = (number: number): number => number < 51 ? 0 : number < 61 ? 1 : number < 71 ? 2 : number < 81 ? 3 : number < 91 ? 4 : 6;
const nudges: Readonly<Record<string, readonly string[]>> = {
  swap: ["Inspect the spare socket's acceptance list.", "One temporary placement can free an occupied destination.", "Look for a cube whose destination will become free next."],
  cycle: ["A cycle needs temporary space outside its final destinations.", "The buffer's key matters as much as its position.", "A required charging stop may also serve as temporary storage."],
  traffic: ["Read the arrows as entry restrictions, not decorative markings.", "The return journey may use a different route.", "Check the cost of moving a parked cube again."],
  latch: ["A memory gate stays open after activation.", "A plate operator may have another final destination.", "Do not confuse a temporary role with a final assignment."],
  and: ["Every linked plate must be powered at the same time.", "Some doors remember that simultaneous signal.", "Check which cubes can fit each plate."],
  transfer: ["Inspect both ends of the transfer link.", "An occupied receiver blocks the whole placement.", "The robot and the transferred cube finish in different places."],
  remote: ["A delivered cube can operate equipment remotely.", "A transfer arrival can power a plate.", "A receiver is a real dock; its occupant may need retrieval."],
  exchange: ["A return channel can create space on the far side.", "A receiver may become the next pickup location.", "Preserve access while rearranging the final destinations."],
  relay: ["Trace the gate's links to both plate docks.", "A remote arrival can supply the missing signal.", "Separate activating the relay from completing the deliveries."],
  vault: ["Inspect which operators fit both sets of plates.", "A remembered signal can release a cube for another job.", "The order of charging stops matters before the final delivery."],
};

export const PUZZLE_LESSONS: readonly Lesson[] = PUZZLE_ROWS.map((row, i): Lesson => {
  const number = 31 + i, targets = puzzleTargets(row), charges = puzzleChargeDocks(row).map(dockId), memory = puzzleMemoryGates(row);
  const reserve = puzzleReserve(number), tuning = PUZZLE_TUNING[i];
  if (!tuning) throw Error(`Missing fixed puzzle tuning for level ${number}`);
  const create = () => ({ ...buildPuzzleRoom(row, tuning.energy), ...(tuning.lanes?.length ? { lanes: tuning.lanes } : {}) });
  const avoid = row.avoid ? ["quiet-patch"] : [];
  const goal = `${targets.map(t => `${t.cubeId.slice(5).toUpperCase()} → Dock ${t.dockId.slice(5)}`).join("; ")}. All other docks empty.${memory.length ? ` Activate ${memory.length === 1 ? "memory Gate 1" : "both memory gates"}.` : ""}${charges.length ? ` Use each charger at Docks ${charges.map(id => id.slice(5)).join(", ")}.` : ""}${avoid.length ? " Never enter quiet-patch." : ""}${reserve ? ` Keep at least ${reserve} energy.` : ""}`;
  const evaluate: Lesson["evaluator"]["evaluate"] = (world, facts) => {
    const delivered = targets.every(t => cubeOn(world, t.cubeId, t.dockId));
    const route = avoid.length ? avoid.some(id => facts.enteredZoneIds.includes(id)) ? "missed" : "kept" : null;
    const extrasEmpty = world.docks.filter(d => !targets.some(t => t.dockId === d.id)).every(d => !world.cubes.some(c => cubeOn(world, c.id, d.id)));
    const charged = charges.every(id => world.docks.find(d => d.id === id)?.charge?.uses === 0);
    const remembered = memory.every(id => world.gates?.find(g => g.id === id)?.latched === true);
    return { delivered, route, asked: facts.asked, met: delivered && route !== "missed" && extrasEmpty && charged && remembered && world.energy >= reserve };
  };
  const hints = (nudges[row.pattern] ?? []).slice(0, hintAllowance(number));
  return { info: { id: row.id, version: 1, number, title: row.title, goal, suggestion: "Write your own instruction.",
    goalDeliveries: targets, create, zoneDescriptions: row.avoid ? { "quiet-patch": "A painted, traversable patch of floor." } : {},
    puzzle: { chapter: PUZZLE_CHAPTERS[Math.floor(i / 10)]!, hints, assistance: hints.length ? `${hints.length} optional ${hints.length === 1 ? "clue" : "clues"}` : "Unassisted puzzle" } },
    evaluator: { id: `${row.id}-objective`, version: 1, card: null, evaluate },
    feedback: (s, e) => {
      if (!s.outcome) return null;
      if (s.outcome.kind !== "executed") return outcomeFeedback(s, s.outcome);
      const problem = executionProblem(s, s.outcome);
      if (e.met) return { result: "Puzzle solved. All final requirements met.", problem, next: null };
      const done = targets.filter(t => cubeOn(s.world, t.cubeId, t.dockId)).length;
      const missing = [...charges.filter(id => s.world.docks.find(d => d.id === id)?.charge?.uses !== 0).map(id => `charger ${id.slice(5)} unused`),
        ...memory.filter(id => !s.world.gates?.find(g => g.id === id)?.latched).map(id => `${id} not activated`)];
      const result = `${done}/${targets.length} final placements.${missing.length ? ` Still required: ${missing.join("; ")}.` : ""}${s.world.energy < reserve ? ` Reserve short by ${reserve - s.world.energy}.` : ""}`;
      return { result: e.route === "missed" ? `${result} A restricted zone was entered.` : result, problem,
        next: e.route === "missed" ? "Reset to clear the route violation." : s.world.energy === 0 ? "Reset to restore the energy budget." : null };
    } };
});
