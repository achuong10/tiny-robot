import type { Cell, World } from "../domain/world.ts";

// Renderer-only geometry and motion. Nothing here feeds back into the
// simulation: the renderer animates committed world transitions and, at rest,
// must show exactly the committed world.

export const TILE = { w: 112, h: 64, v: 65 } as const; // v: screen px per tile unit of height
export type Point = Readonly<{ x: number; y: number }>;
export type Facing = "south" | "east" | "north" | "west"; // +y, +x, -y, -x

// Grid (u, v) and height z in px to scene coordinates. u grows down-right, v down-left.
export const project = (u: number, v: number, z = 0): Point =>
  ({ x: (u - v) * TILE.w / 2, y: (u + v) * TILE.h / 2 - z });

// Painter's order for actors standing on the floor: larger u + v is nearer the viewer.
export const depth = (u: number, v: number): number => u + v;

export const facingToward = (from: Cell, to: Cell): Facing =>
  to.x > from.x ? "east" : to.x < from.x ? "west" : to.y < from.y ? "north" : "south";

export type Step =
  | Readonly<{ kind: "move"; from: Cell; to: Cell; facing: Facing }>
  | Readonly<{ kind: "pickup"; cubeId: string; from: Cell; facing: Facing }>
  | Readonly<{ kind: "transfer"; cubeId: string; via: Cell; to: Cell; facing: Facing }>
  | Readonly<{ kind: "place"; cubeId: string; to: Cell; facing: Facing }>;

// The fixed parts of a room the scene draws once: size, cube identities,
// docks, walls and zones. Worlds with equal keys animate within one scene;
// a different key (another lesson, or a replay of one) rebuilds the scene.
export const layoutKey = (w: World): string => JSON.stringify([w.size, w.cubes.map(c => [c.id, c.label, c.moveCost ?? 1]),
  w.docks.map(d => [d.id, d.label, d.cell.x, d.cell.y, d.charge?.amount ?? null, d.accepts ?? null, d.transferTo ?? null]), w.walls.map(c => [c.x, c.y]),
  Object.keys(w.zones).sort().map(id => [id, (w.zones[id] ?? []).map(c => [c.x, c.y])]),
  (w.gates ?? []).map(g => [g.id, g.label, g.cell.x, g.cell.y, g.plateId, g.requires ?? null, g.latch ?? false]),
  (w.lanes ?? []).map(l => [l.cell.x, l.cell.y, l.direction])]);

const sameCubes =(a: World, b: World, except: string | null): boolean => a.cubes.length === b.cubes.length &&
  a.cubes.every((c, i) => { const d = b.cubes[i]; return d !== undefined && d.id === c.id &&
    (c.id === except || (c.cell === null ? d.cell === null : d.cell !== null && d.cell.x === c.cell.x && d.cell.y === c.cell.y)); });

// The single microstep between two committed worlds, or null when the change
// is not one microstep (reset, model switch, replay jump): the renderer snaps.
export function stepBetween(prev: World, next: World): Step | null {
  const dx = next.robot.x - prev.robot.x, dy = next.robot.y - prev.robot.y;
  if (Math.abs(dx) + Math.abs(dy) === 1)
    return prev.held === next.held && sameCubes(prev, next, null)
      ? { kind: "move", from: prev.robot, to: next.robot, facing: facingToward(prev.robot, next.robot) } : null;
  if (dx !== 0 || dy !== 0) return null;
  if (prev.held === null && next.held !== null) {
    const from = prev.cubes.find(c => c.id === next.held)?.cell;
    return from && sameCubes(prev, next, next.held)
      ? { kind: "pickup", cubeId: next.held, from, facing: facingToward(prev.robot, from) } : null;
  }
  if (prev.held !== null && next.held === null) {
    const to = next.cubes.find(c => c.id === prev.held)?.cell;
    const receiver = next.docks.find(d => to && d.cell.x === to.x && d.cell.y === to.y);
    const sender = prev.docks.find(d => d.transferTo === receiver?.id && Math.abs(d.cell.x - prev.robot.x) + Math.abs(d.cell.y - prev.robot.y) === 1);
    if (to && sender && sameCubes(prev, next, prev.held))
      return { kind: "transfer", cubeId: prev.held, via: sender.cell, to, facing: facingToward(prev.robot, sender.cell) };
    return to && sameCubes(prev, next, prev.held)
      ? { kind: "place", cubeId: prev.held, to, facing: facingToward(prev.robot, to) } : null;
  }
  return null;
}

// hand: 0 on the floor at `floor`, 1 carried. Robot position is the cell
// corner, as in World; the renderer centres it.
export type CubePose = Readonly<{ id: string; floor: Cell | null; hand: number }>;
export type Pose = Readonly<{ robot: Point; facing: Facing; cubes: readonly CubePose[] }>;

export const restPose = (world: World, facing: Facing): Pose => ({ robot: world.robot, facing,
  cubes: world.cubes.map(c => ({ id: c.id, floor: c.cell, hand: c.cell === null ? 1 : 0 })) });

const ease = (t: number): number => { const s = t * t * (3 - 2 * t); return (s + t) / 2; };
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

// Pose partway through the action part of a step (after any turn). t in [0, 1].
export function poseAt(prev: World, step: Step, t: number): Pose {
  const k = clamp01(t);
  const base = restPose(prev, step.facing);
  if (step.kind === "move") {
    const e = ease(k);
    return { ...base, robot: { x: step.from.x + (step.to.x - step.from.x) * e, y: step.from.y + (step.to.y - step.from.y) * e } };
  }
  if (step.kind === "pickup")
    return { ...base, cubes: base.cubes.map(c => c.id === step.cubeId ? { id: c.id, floor: k >= 1 ? null : step.from, hand: k } : c) };
  if (step.kind === "transfer") return { ...base, cubes: base.cubes.map(c => c.id === step.cubeId ?
    k < 0.5 ? { id: c.id, floor: k <= 0 ? null : step.via, hand: 1 - 2 * k } : { id: c.id, floor: step.to, hand: 0 } : c) };
  return { ...base, cubes: base.cubes.map(c => c.id === step.cubeId ? { id: c.id, floor: k <= 0 ? null : step.to, hand: 1 - k } : c) };
}

// Durations in ms within the DESIGN.md ranges; reduced motion drops turns
// and shortens transitions. Speed is a replay multiplier (1 or 2).
export const MOTION = {
  normal: { turn: 140, move: 240, pickup: 340, place: 340, transfer: 480, success: 800 },
  reduced: { turn: 0, move: 150, pickup: 180, place: 180, transfer: 240, success: 0 },
} as const;

export function timing(step: Step, facing: Facing, reduced: boolean, speed: number): Readonly<{ turn: number; action: number }> {
  const m = reduced ? MOTION.reduced : MOTION.normal;
  return { turn: step.facing === facing ? 0 : m.turn / speed, action: m[step.kind] / speed };
}
