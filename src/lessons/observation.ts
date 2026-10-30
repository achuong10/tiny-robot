import { gateOpen } from "../domain/world.ts";
import type { Cell, Direction, World } from "../domain/world.ts";

// Everything the model may see, copied field by field from the world.
// Private objectives, task cards and feedback never pass through here.
export type Observation = Readonly<{
  gridSize: number;
  robot: Readonly<{ cell: Cell; holding: string | null }>;
  energy: number;
  cubes: readonly Readonly<{ id: string; label: string; cell: Cell | null; moveCost?: 2 }>[];
  docks: readonly Readonly<{ id: string; label: string; cell: Cell; empty: boolean; charge?: Readonly<{ amount: number; uses: number }>;
    accepts?: readonly string[]; transferTo?: string }>[];
  walls: readonly Cell[];
  zones: readonly Readonly<{ id: string; description: string; cells: readonly Cell[] }>[];
  gates?: readonly Readonly<{ id: string; label: string; cell: Cell; plateId: string; open: boolean;
    requires?: readonly string[]; latch?: true; latched?: boolean }>[];
  lanes?: readonly Readonly<{ cell: Cell; direction: Direction }>[];
}>;

const copy = (c: Cell): Cell => ({ x: c.x, y: c.y });

export function observe(world: World, zoneDescriptions: Readonly<Record<string, string>>): Observation {
  return {
    gridSize: world.size,
    robot: { cell: copy(world.robot), holding: world.held },
    energy: world.energy,
    cubes: world.cubes.map(c => ({ id: c.id, label: c.label, cell: c.cell ? copy(c.cell) : null, ...(c.moveCost ? { moveCost: c.moveCost } : {}) })),
    docks: world.docks.map(d => ({ id: d.id, label: d.label, cell: copy(d.cell),
      empty: !world.cubes.some(c => c.cell !== null && c.cell.x === d.cell.x && c.cell.y === d.cell.y),
      ...(d.charge ? { charge: { amount: d.charge.amount, uses: d.charge.uses } } : {}),
      ...(d.accepts ? { accepts: [...d.accepts] } : {}), ...(d.transferTo ? { transferTo: d.transferTo } : {}) })),
    walls: world.walls.map(copy),
    zones: Object.keys(world.zones).sort().map(id => ({
      id, description: zoneDescriptions[id] ?? "A marked area of the floor.",
      cells: (world.zones[id] ?? []).map(copy),
    })),
    ...(world.gates ? { gates: world.gates.map(g => ({ id: g.id, label: g.label, cell: copy(g.cell), plateId: g.plateId, open: gateOpen(world, g),
      ...(g.requires ? { requires: [...g.requires] } : {}), ...(g.latch ? { latch: true as const, latched: !!g.latched } : {}) })) } : {}),
    ...(world.lanes ? { lanes: world.lanes.map(l => ({ cell: copy(l.cell), direction: l.direction })) } : {}),
  };
}
