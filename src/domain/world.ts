export type Cell = Readonly<{ x: number; y: number }>;
export type Cube = Readonly<{ id: string; label: string; cell: Cell | null }>;
export type Dock = Readonly<{ id: string; label: string; cell: Cell }>;
export type World = Readonly<{
  size: number; robot: Cell; held: string | null; energy: number;
  cubes: readonly Cube[]; docks: readonly Dock[]; walls: readonly Cell[];
  zones: Readonly<Record<string, readonly Cell[]>>;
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
const occupied = (w: World, p: Cell): boolean =>
  w.walls.some(c => sameCell(c, p)) || w.cubes.some(c => c.cell !== null && sameCell(c.cell, p));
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
        if (!inBounds(world, next) || occupied(world, next) ||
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
    for (const cell of path) {
      if (current.energy < 1) return { world: current, frames, error: "Out of energy." };
      current = { ...current, robot: cell, energy: current.energy - 1 };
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
    return { world: next, frames: [{ world: next, description: `Picked up ${cube.label}.` }], error: null };
  }
  const dock = world.docks.find(d => d.id === action.destinationId);
  if (!dock) return failure(world, "Unknown dock.");
  if (world.held === null) return failure(world, "The robot is not carrying a cube.");
  if (!adjacent(world.robot, dock.cell)) return failure(world, "Placement requires cardinal adjacency.");
  if (occupied(world, dock.cell)) return failure(world, "The dock is occupied.");
  const next: World = { ...world, held: null, energy: world.energy - 1,
    cubes: world.cubes.map(c => c.id === world.held ? { ...c, cell: dock.cell } : c) };
  return { world: next, frames: [{ world: next, description: `Placed the cube on ${dock.label}.` }], error: null };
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

