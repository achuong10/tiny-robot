import type { Action, World } from "../domain/world.ts";
import { sameCell } from "../domain/world.ts";

export function createFirstRoom(): World {
  return {
    size: 6, robot: { x: 1, y: 1 }, held: null, energy: 40,
    cubes: [
      { id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 4, y: 2 } },
    ],
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 4, y: 4 } }],
    walls: [], zones: {},
  };
}
// Scripted delivery of one cube to Dock 1; not model output.
export const scriptedDelivery = (cubeId: string): readonly Action[] => [
  { kind: "move_to", targetId: cubeId, avoidZoneIds: [] },
  { kind: "pick_up", objectId: cubeId },
  { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] },
  { kind: "place", destinationId: "dock-1" },
];
export const deliveryFixture: readonly Action[] = scriptedDelivery("cube-a");
export function objectiveComplete(world: World): boolean {
  const cube = world.cubes.find(c => c.id === "cube-a");
  const dock = world.docks.find(d => d.id === "dock-1");
  return cube?.cell != null && dock !== undefined && sameCell(cube.cell, dock.cell);
}

