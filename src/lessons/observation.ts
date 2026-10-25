import type { Cell, World } from "../domain/world.ts";

// Everything the model may see, copied field by field from the world.
// Private objectives, task cards and feedback never pass through here.
export type Observation = Readonly<{
  gridSize: number;
  robot: Readonly<{ cell: Cell; holding: string | null }>;
  energy: number;
  cubes: readonly Readonly<{ id: string; label: string; cell: Cell | null }>[];
  docks: readonly Readonly<{ id: string; label: string; cell: Cell; empty: boolean }>[];
  walls: readonly Cell[];
  zones: readonly Readonly<{ id: string; description: string; cells: readonly Cell[] }>[];
}>;

const copy = (c: Cell): Cell => ({ x: c.x, y: c.y });

export function observe(world: World, zoneDescriptions: Readonly<Record<string, string>>): Observation {
  return {
    gridSize: world.size,
    robot: { cell: copy(world.robot), holding: world.held },
    energy: world.energy,
    cubes: world.cubes.map(c => ({ id: c.id, label: c.label, cell: c.cell ? copy(c.cell) : null })),
    docks: world.docks.map(d => ({ id: d.id, label: d.label, cell: copy(d.cell),
      empty: !world.cubes.some(c => c.cell !== null && c.cell.x === d.cell.x && c.cell.y === d.cell.y) })),
    walls: world.walls.map(copy),
    zones: Object.keys(world.zones).sort().map(id => ({
      id, description: zoneDescriptions[id] ?? "A marked area of the floor.",
      cells: (world.zones[id] ?? []).map(copy),
    })),
  };
}
