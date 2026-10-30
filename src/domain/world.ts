export type Cell = Readonly<{ x: number; y: number }>;
export type Cube = Readonly<{ id: string; label: string; cell: Cell | null; moveCost?: 2 }>;
export type Dock = Readonly<{ id: string; label: string; cell: Cell; charge?: Readonly<{ amount: number; uses: number }>;
  accepts?: readonly string[]; transferTo?: string }>;
export type Gate = Readonly<{ id: string; label: string; cell: Cell; plateId: string;
  requires?: readonly string[]; latch?: true; latched?: boolean }>;
export type Direction = "north" | "west" | "east" | "south";
export type Lane = Readonly<{ cell: Cell; direction: Direction }>;
export type World = Readonly<{
  size: number; robot: Cell; held: string | null; energy: number;
  cubes: readonly Cube[]; docks: readonly Dock[]; walls: readonly Cell[];
  zones: Readonly<Record<string, readonly Cell[]>>;
  gates?: readonly Gate[];
  lanes?: readonly Lane[];
}>;
export type Action =
  | Readonly<{ kind: "move_to"; targetId: string; avoidZoneIds: readonly string[] }>
  | Readonly<{ kind: "pick_up"; objectId: string }>
  | Readonly<{ kind: "place"; destinationId: string }>;
export type Frame = Readonly<{ world: World; description: string }>;
export type Result = Readonly<{ world: World; frames: readonly Frame[]; error: string | null }>;

export const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;
const adjacent = (a: Cell, b: Cell): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const key = (p: Cell): string => `${p.x},${p.y}`;
const inBounds = (w: World, p: Cell): boolean =>
  Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < w.size && p.y < w.size;
export const gatePowered = (w: World, gate: Gate): boolean => [gate.plateId, ...(gate.requires ?? [])].every(id => {
  const plate = w.docks.find(d => d.id === id);
  return plate !== undefined && w.cubes.some(c => c.cell !== null && sameCell(c.cell, plate.cell));
});
export const gateOpen = (w: World, gate: Gate): boolean => !!(gate.latch && gate.latched) || gatePowered(w, gate);
export function activateLatches(w: World): World {
  if (!w.gates?.some(g => g.latch && !g.latched && gatePowered(w, g))) return w;
  return { ...w, gates: w.gates.map(g => g.latch && gatePowered(w, g) ? { ...g, latched: true } : g) };
}
const followsLane = (w: World, from: Cell, to: Cell): boolean => {
  const lane = w.lanes?.find(l => sameCell(l.cell, to));
  if (!lane) return true;
  return lane.direction === "east" ? to.x > from.x : lane.direction === "west" ? to.x < from.x
    : lane.direction === "south" ? to.y > from.y : to.y < from.y;
};
const occupied = (w: World, p: Cell): boolean =>
  w.walls.some(c => sameCell(c, p)) || w.cubes.some(c => c.cell !== null && sameCell(c.cell, p)) ||
  (w.gates ?? []).some(g => sameCell(g.cell, p) && !gateOpen(w, g));
const failure = (world: World, error: string): Result => ({ world, frames: [], error });

// Breadth-first search: north, west, east, south; equal-distance approaches
// use row then column order. No private objective enters routing.
function route(world: World, target: Cell, avoid: readonly Cell[]): readonly Cell[] | null {
  const queue: { cell: Cell; path: readonly Cell[] }[] = [{ cell: world.robot, path: [] }];
  const seen = new Set([key(world.robot)]);
  while (queue.length > 0) {
    const level = queue.splice(0, queue.length);
    const approaches = level.filter(n => adjacent(n.cell, target))
      .sort((a, b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x);
    if (approaches[0]) return approaches[0].path;
    for (const { cell, path } of level) {
      for (const next of [
        { x: cell.x, y: cell.y - 1 }, { x: cell.x - 1, y: cell.y },
        { x: cell.x + 1, y: cell.y }, { x: cell.x, y: cell.y + 1 },
      ]) {
        if (!inBounds(world, next) || occupied(world, next) || !followsLane(world, cell, next) ||
            avoid.some(c => sameCell(c, next)) || seen.has(key(next))) continue;
        seen.add(key(next));
        queue.push({ cell: next, path: [...path, next] });
      }
    }
  }
  return null;
}

export function applyAction(world: World, action: Action): Result {
  if (action.kind === "move_to") {
    const target = world.cubes.find(c => c.id === action.targetId)?.cell ??
      world.docks.find(d => d.id === action.targetId)?.cell;
    if (!target) return failure(world, "Target is missing or currently carried.");
    const avoid: Cell[] = [];
    for (const id of action.avoidZoneIds) {
      const zone = Object.hasOwn(world.zones, id) ? world.zones[id] : undefined;
      if (!zone) return failure(world, `Unknown avoidance zone: ${id}`);
      avoid.push(...zone);
    }
    const path = route(world, target, avoid);
    if (path === null) return failure(world, "No legal route to the target.");
    const frames: Frame[] = [];
    let current = world;
    const cost = world.cubes.find(c => c.id === world.held)?.moveCost ?? 1;
    for (const cell of path) {
      if (current.energy < cost) return { world: current, frames, error: "Out of energy." };
      current = { ...current, robot: cell, energy: current.energy - cost };
      frames.push({ world: current, description: `Moved to (${cell.x}, ${cell.y}).` });
    }
    return { world: current, frames, error: null };
  }
  if (world.energy < 1) return failure(world, "Out of energy.");
  if (action.kind === "pick_up") {
    const cube = world.cubes.find(c => c.id === action.objectId);
    if (!cube?.cell) return failure(world, "Cube is missing or already carried.");
    if (world.held !== null) return failure(world, "The robot is already carrying a cube.");
    if (!adjacent(world.robot, cube.cell)) return failure(world, "Pickup requires cardinal adjacency.");
    const next: World = { ...world, held: cube.id, energy: world.energy - 1,
      cubes: world.cubes.map(c => c.id === cube.id ? { ...c, cell: null } : c) };
    if ((next.gates ?? []).some(g => sameCell(g.cell, next.robot) && !gateOpen(next, g)))
      return failure(world, "Cannot close a gate while the robot is in its doorway. Move clear first.");
    return { world: next, frames: [{ world: next, description: `Picked up ${cube.label}.` }], error: null };
  }
  const dock = world.docks.find(d => d.id === action.destinationId);
  if (!dock) return failure(world, "Unknown dock.");
  if (world.held === null) return failure(world, "The robot is not carrying a cube.");
  if (!adjacent(world.robot, dock.cell)) return failure(world, "Placement requires cardinal adjacency.");
  if (occupied(world, dock.cell)) return failure(world, "The dock is occupied.");
  if (dock.accepts && !dock.accepts.includes(world.held)) return failure(world, `${dock.label} does not accept this cube.`);
  const landing = dock.transferTo ? world.docks.find(d => d.id === dock.transferTo) : dock;
  if (!landing || landing.transferTo) return failure(world, "Transfer receiver is missing or is another sender.");
  if (landing !== dock && occupied(world, landing.cell)) return failure(world, "The transfer receiver is occupied.");
  if (landing.accepts && !landing.accepts.includes(world.held)) return failure(world, "The transfer receiver does not accept this cube.");
  const charging = landing.charge !== undefined && landing.charge.uses > 0;
  const next = activateLatches({ ...world, held: null, energy: world.energy - 1 + (charging ? landing.charge!.amount : 0),
    cubes: world.cubes.map(c => c.id === world.held ? { ...c, cell: landing.cell } : c),
    ...(charging ? { docks: world.docks.map(d => d.id === landing.id ? { ...d, charge: { ...landing.charge!, uses: landing.charge!.uses - 1 } } : d) } : {}) });
  return { world: next, frames: [{ world: next, description: `Placed the cube on ${dock.label}.${landing !== dock ? ` Transferred to ${landing.label}.` : ""}${charging ? ` Recharged ${landing.charge!.amount} energy; ${landing.charge!.uses - 1} charges remain.` : ""}` }], error: null };
}

export function runPlan(initial: World, actions: readonly Action[]): Result {
  let world = initial;
  const frames: Frame[] = [];
  for (const action of actions) {
    const result = applyAction(world, action);
    frames.push(...result.frames);
    world = result.world;
    if (result.error !== null) return { world, frames, error: result.error };
  }
  return { world, frames, error: null };
}

