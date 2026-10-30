import { activateLatches } from "../domain/world.ts";
import type { Cell, Cube, Dock, Gate, World } from "../domain/world.ts";
import type { DeliveryTarget } from "./lesson.ts";
import type { PuzzleRow } from "./puzzle-catalog.ts";

const c = (x: number, y: number): Cell => ({ x, y });
export const cubeId = (letter: string): string => `cube-${letter}`;
export const dockId = (number: number): string => `dock-${number}`;
export const operatorRoles = (r: PuzzleRow): readonly string[] => {
  const ids = ["b", "c", "d"], k = r.roleShift ?? 0;
  return [ids[k % 3]!, ids[(k + 1) % 3]!, ids[(k + 2) % 3]!];
};
export function puzzleTargets(r: PuzzleRow): readonly DeliveryTarget[] {
  let targets: readonly (readonly [string, number])[];
  const a = r.reverse ? 2 : 1, b = r.reverse ? 1 : 2;
  if (["swap", "cycle", "traffic"].includes(r.pattern)) targets = r.pattern === "swap"
    ? [["a", r.reverse ? 1 : 2], ["b", r.reverse ? 2 : 1], ["c", 8]]
    : r.reverse ? [["a", 8], ["b", 1], ["c", 2]] : [["a", 2], ["b", 8], ["c", 1]];
  else if (r.pattern === "and" && !r.latch) targets = [["a", a], ["b", 3], ["c", 5]];
  else if (r.pattern === "transfer") targets = [["a", 1], ["b", r.latch ? 8 : 3], ["c", 2]];
  else if (r.pattern === "remote") targets = [["a", 1], ["b", r.latch ? 2 : 3], ["c", 8]];
  else if (r.pattern === "exchange") targets = [["a", 2], ["b", 8], ["c", 1]];
  else if (r.pattern === "vault") {
    const [one, two, three] = operatorRoles(r);
    targets = [["a", a], [one!, b], [two!, 8], [three!, 7]];
  } else targets = [["a", a], ["b", b], ["c", 8]];
  return targets.map(([id, dock]) => ({ cubeId: cubeId(id), dockId: dockId(dock) }));
}
export function puzzleChargeDocks(r: PuzzleRow): readonly number[] {
  if (!r.charged) return [];
  if (["swap", "cycle", "traffic"].includes(r.pattern)) return r.detour ? [7, 6] : [7];
  if (r.pattern === "transfer") return [1];
  if (r.pattern === "remote") return r.ports ? [3, 2] : [3];
  if (r.pattern === "exchange") return [5, 8];
  if (r.pattern === "relay") return r.detour ? [6, 8] : [8];
  if (r.pattern === "vault") return r.detour ? [5, 6, 10] : [5, 6];
  return r.detour ? [5, 6] : [5];
}
export function puzzleMemoryGates(r: PuzzleRow): readonly string[] {
  if (r.pattern === "vault") return ["gate-1", "gate-2"];
  return ["latch", "exchange", "relay"].includes(r.pattern) || r.latch ? ["gate-1"] : [];
}

// Authored board builders. No solving or solution sequence runs in gameplay.
export function buildPuzzleRoom(r: PuzzleRow, energy: number): World {
  const n = r.size, m = Math.floor(n / 2), variant = r.variant;
  let robot = c(0, 1), walls: Cell[] = [], gates: Gate[] = [];
  const positions = new Map<number, Cell>([[1, c(n - 1, 1)], [2, c(n - 1, n - 2)], [3, c(0, n - 2)],
    [4, c(0, 0)], [5, c(m - 1, n - 1)], [6, c(m - 1, 0)], [7, c(0, n - 1)], [8, c(n - 1, n - 1)]]);
  let cubes: Cube[] = [
    { id: "cube-a", label: "Red cube A", cell: c(1, 1), ...(r.heavy ? { moveCost: 2 as const } : {}) },
    { id: "cube-b", label: "Blue cube B", cell: c(1, n - 2) },
    { id: "cube-c", label: "Yellow cube C", cell: c(0, n - 1) },
  ];
  const dockProps = new Map<number, Partial<Dock>>();
  const prop = (id: number, p: Partial<Dock>) => dockProps.set(id, { ...dockProps.get(id), ...p });
  const key = (id: number, letters: readonly string[]) => prop(id, { accepts: letters.map(cubeId) });
  const on = (letter: string, dock: number) => { cubes = cubes.map(cube => cube.id === cubeId(letter) ? { ...cube, cell: positions.get(dock)! } : cube); };
  const sorting = ["swap", "cycle", "traffic"].includes(r.pattern);
  if (sorting) {
    const masks = [[], [[3, 1], [3, 2], [3, 3]], [[1, 3], [2, 3], [3, 3], [4, 3]],
      [[2, 2], [3, 2], [2, 3], [3, 3]], [[2, 1], [2, 2], [2, 3], [3, 3], [4, 3]],
      [[2, 2], [4, 2], [2, 4], [4, 4]], [[3, 1], [3, 2], [3, 4]],
      [[2, 1], [3, 2], [4, 3], [1, 3]], [], [[2, 2], [3, 2], [4, 2], [2, 4], [3, 4], [4, 4]]];
    walls = (masks[variant % 10] ?? []).map(([x, y]) => c(x!, y!));
    if (variant % 10 === 8) for (let x = 2; x < n - 2; x++) for (let y = 2; y < n - 2; y++) walls.push(c(x, y));
    on("a", r.pattern === "swap" && r.reverse ? 2 : 1); on("b", r.pattern === "swap" && r.reverse ? 1 : 2);
    if (r.pattern !== "swap") on("c", 8);
    else cubes = cubes.map(cube => cube.id === "cube-c" ? { ...cube, cell: c(1, n - 1) } : cube);
    const keep = new Set([1, 2, 7, 8, ...(r.detour ? [6] : [])]);
    for (const id of positions.keys()) if (!keep.has(id)) positions.delete(id);
    for (const t of puzzleTargets(r)) key(Number(t.dockId.slice(5)), [t.cubeId.slice(5)]);
    key(7, [r.pivot ?? "a"]);
    if (r.detour) key(6, ["b"]);
  } else if (r.pattern === "vault") {
    const y1 = 2 + variant % 3, y2 = 3 + Math.floor(variant / 3) % 3;
    walls = [...Array.from({ length: n }, (_, y) => c(2, y)).filter(p => p.y !== y1),
      ...Array.from({ length: n }, (_, y) => c(n - 3, y)).filter(p => p.y !== y2)];
    positions.set(3, c(0, n - 2)); positions.set(4, c(3, n - 2)); positions.set(5, c(0, 0));
    positions.set(6, c(3, 0)); positions.set(7, c(1, n - 1));
    const [one, two, three] = operatorRoles(r);
    cubes = cubes.filter(cube => cube.id === "cube-a");
    const labels: Record<string, string> = { b: "Blue cube B", c: "Yellow cube C", d: "Green cube D" };
    for (const [letter, pos] of [[one!, c(1, n - 2)], [two!, c(0, n - 1)], [three!, c(3, n - 1)]] as const)
      cubes.push({ id: cubeId(letter), label: labels[letter]!, cell: pos, ...(r.extraHeavy && letter === one ? { moveCost: 2 as const } : {}) });
    key(3, [one!]); key(5, [two!]); key(4, [two!]); key(6, [three!]); key(7, [three!]);
    gates = [{ id: "gate-1", label: "Gate 1", cell: c(2, y1), plateId: "dock-3", requires: ["dock-5"], latch: true, latched: false },
      { id: "gate-2", label: "Gate 2", cell: c(n - 3, y2), plateId: "dock-4", requires: ["dock-6"], latch: true, latched: false }];
    if (r.ports) { positions.set(9, c(4, n - 1)); prop(9, { transferTo: "dock-6" }); key(9, [three!]); }
    if (r.detour) { positions.set(10, c(0, 2)); key(10, ["a"]); }
    if (r.rightCargo) on("a", 1);
    for (const t of puzzleTargets(r)) key(Number(t.dockId.slice(5)), [t.cubeId.slice(5)]);
  } else {
    const pass = 1 + variant % (n - 2);
    walls = Array.from({ length: n }, (_, y) => c(m, y)).filter(p => p.y !== pass);
    const memory = ["latch", "exchange", "relay"].includes(r.pattern) || r.latch;
    gates = [{ id: "gate-1", label: "Gate 1", cell: c(m, pass), plateId: "dock-3", ...(memory ? { latch: true as const, latched: false } : {}) }];
    key(3, ["b"]);
    if (r.pattern === "and") { gates = gates.map(g => ({ ...g, requires: ["dock-5"] })); key(5, ["c"]); }
    if (r.pattern === "transfer") {
      on("c", 1); prop(4, { transferTo: "dock-1" }); key(4, ["a"]); key(1, ["a"]); key(2, ["c"]);
    }
    if (r.pattern === "remote") {
      positions.set(3, c(n - 1, n - 1)); positions.set(8, c(n - 2, n - 1)); prop(4, { transferTo: "dock-3" }); key(4, ["b"]);
      if (r.ports) { prop(6, { transferTo: "dock-2" }); key(6, ["c"]); }
    }
    if (r.pattern === "exchange") {
      positions.set(6, c(n - 1, n - 1)); positions.set(8, c(n - 2, n - 1));
      prop(6, { transferTo: "dock-5" }); prop(4, { transferTo: "dock-2" }); key(6, ["a"]); key(4, ["a"]); key(5, ["a"]);
      on("a", 1); on("c", 2); key(1, ["c"]); key(2, ["a"]); key(8, ["b"]);
    }
    if (r.pattern === "relay") {
      positions.set(5, c(n - 1, n - 1)); positions.set(8, c(n - 2, n - 1));
      gates = gates.map(g => ({ ...g, requires: ["dock-5"] })); prop(4, { transferTo: "dock-5" }); key(4, ["c"]); key(5, ["c"]);
    }
    const keep = new Set([1, 2, 3, 8, ...(["and", "relay", "exchange"].includes(r.pattern) || r.charged ? [5] : []),
      ...(["transfer", "remote", "exchange", "relay"].includes(r.pattern) ? [4] : []),
      ...(r.detour || r.pattern === "exchange" || r.ports ? [6] : [])]);
    for (const id of positions.keys()) if (!keep.has(id)) positions.delete(id);
    if (!["transfer", "exchange"].includes(r.pattern)) for (const t of puzzleTargets(r)) key(Number(t.dockId.slice(5)), [t.cubeId.slice(5)]);
    if (r.pattern === "remote" && r.ports) key(2, ["b", "c"]);
  }
  for (const id of puzzleChargeDocks(r)) {
    const amount = r.pattern === "vault" ? id === 5 ? 34 : id === 6 ? 28 : 18 : r.heavy ? 24 : 16;
    prop(id, { charge: { amount, uses: 1 } });
  }
  const docks: Dock[] = [...positions].sort(([a], [b]) => a - b).map(([id, cell]) => ({ id: dockId(id), label: `Dock ${id}`, cell, ...dockProps.get(id) }));
  const zones = r.avoid ? { "quiet-patch": [c(0, 3)] } : {};
  // Keep the open room's optional scenery off its sockets and starting cubes.
  walls = walls.filter(p => !docks.some(d => d.cell.x === p.x && d.cell.y === p.y) && !cubes.some(cube => cube.cell?.x === p.x && cube.cell.y === p.y));
  if (cubes.some(cube => cube.cell?.x === robot.x && cube.cell.y === robot.y)) robot = c(1, 0);
  return activateLatches({ size: n, robot, held: null, energy, cubes, docks, walls, zones, ...(gates.length ? { gates } : {}) });
}
