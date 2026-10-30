// Authored solution witnesses. Developer verification only; never imported by
// gameplay, injected into model requests or presented as model responses.
import { authoredDelivery } from "../src/lessons/advanced.ts";
import type { PuzzleRow } from "../src/lessons/puzzle-catalog.ts";
import { PUZZLE_ROWS } from "../src/lessons/puzzle-catalog.ts";
import { operatorRoles, puzzleTargets } from "../src/lessons/puzzle-layouts.ts";
import { PUZZLE_LESSONS } from "../src/lessons/puzzles.ts";

export type PuzzleMove = readonly [string, number];
export function puzzleWitness(row: PuzzleRow): readonly PuzzleMove[] {
  const a = row.reverse ? 2 : 1, b = row.reverse ? 1 : 2;
  if (["swap", "cycle", "traffic"].includes(row.pattern)) {
    const locations = new Map<string, number>([["a", row.pattern === "swap" && row.reverse ? 2 : 1], ["b", row.pattern === "swap" && row.reverse ? 1 : 2], ["c", row.pattern === "swap" ? 0 : 8]]);
    const moves: PuzzleMove[] = [], pivot = row.pivot ?? "a";
    moves.push([pivot, 7]); locations.set(pivot, 7);
    const targets = puzzleTargets(row).map(t => [t.cubeId.slice(5), Number(t.dockId.slice(5))] as const);
    const pending = new Map(targets);
    while (pending.size) {
      const free = [...pending].find(([cube, dock]) => locations.get(cube) === dock || ![...locations].some(([other, at]) => other !== cube && at === dock));
      if (!free) throw Error(`Authored cycle has no free destination: ${row.id}`);
      const [cube, dock] = free;
      if (row.detour && cube === "b") { moves.push([cube, 6]); locations.set(cube, 6); }
      if (locations.get(cube) !== dock) moves.push([cube, dock]);
      locations.set(cube, dock); pending.delete(cube);
    }
    return moves;
  }
  if (row.pattern === "vault") {
    const [one, two, three] = operatorRoles(row);
    return [[one!, 3], [two!, 5], [two!, 4], [three!, row.ports ? 9 : 6],
      ...(row.detour ? [["a", 10] as const] : []), ["a", a], [one!, b], [two!, 8], [three!, 7]];
  }
  if (row.pattern === "transfer") return [["b", 3], ["c", 2], ["a", 4], ...(row.latch ? [["b", 8] as const] : [])];
  if (row.pattern === "remote") return [["b", 4], ["a", 1], ...(row.ports ? [["c", 6] as const] : []), ["c", 8], ...(row.latch ? [["b", 2] as const] : [])];
  if (row.pattern === "exchange") return [["b", 3], ["a", 6], ["c", 1], ["b", 8], ["a", 4]];
  if (row.pattern === "relay") return [...(row.detour ? [["b", 6] as const] : []), ["b", 3], ["c", 4], ["a", a], ["c", 8], ["b", b]];
  if (row.pattern === "and") return [["b", 3], ["c", 5], ...(row.detour ? [["a", 6] as const] : []), ["a", a],
    ...(row.latch ? [["b", b] as const, ["c", 8] as const] : [])];
  return [...(row.charged ? [["c", 5] as const] : []), ["b", 3], ...(row.detour ? [["a", 6] as const] : []), ["a", a], ["b", b], ["c", 8]];
}
export const puzzleFixtures = PUZZLE_ROWS.map((row, i) => ({ row, lesson: PUZZLE_LESSONS[i]!,
  stages: puzzleWitness(row).map(([cube, dock]) => authoredDelivery(`cube-${cube}`, `dock-${dock}`, row.avoid ? ["quiet-patch"] : [])) }));
