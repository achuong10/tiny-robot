import { describe, expect, it } from "vitest";
import { applyAction, runPlan, sameCell } from "../src/domain/world.ts";
import { createFirstRoom, deliveryFixture, objectiveComplete } from "../src/lessons/first-room.ts";
import { cubeOn } from "../src/lessons/lesson.ts";
import { createStripRoom, STRIP, stripDelivery } from "../src/lessons/marked-strip.ts";
import { cardDelivery, createCardRoom } from "../src/lessons/task-card.ts";

describe("first room domain", () => {
  it("delivers A, leaves B untouched and preserves the initial snapshot", () => {
    const initial = createFirstRoom();
    const before = structuredClone(initial);
    const result = runPlan(initial, deliveryFixture);
    expect(result.error).toBeNull();
    expect(objectiveComplete(result.world)).toBe(true);
    expect(result.world.cubes.find(c => c.id === "cube-b")?.cell).toEqual({ x: 4, y: 2 });
    expect(result.world.energy).toBe(33);
    expect(initial).toEqual(before);
    expect(result.frames).toHaveLength(7);
  });
  it("rejects a nonadjacent pickup without changing state", () => {
    const initial = createFirstRoom();
    const result = applyAction(initial, { kind: "pick_up", objectId: "cube-a" });
    expect(result.error).toContain("adjacency");
    expect(result.world).toBe(initial);
    expect(result.frames).toEqual([]);
  });
  it("keeps the executed prefix on energy exhaustion and skips remaining actions", () => {
    const initial = { ...createFirstRoom(), energy: 2 };
    const result = runPlan(initial, deliveryFixture);
    expect(result.error).toBe("Out of energy.");
    expect(result.world.energy).toBe(0);
    expect(result.world.held).toBe("cube-a");
    expect(objectiveComplete(result.world)).toBe(false);
  });
  it("rejects unknown zones instead of silently ignoring them", () => {
    const initial = createFirstRoom();
    expect(applyAction(initial, { kind: "move_to", targetId: "cube-a", avoidZoneIds: ["missing"] }).error).toContain("Unknown avoidance");
  });
  it("honors supplied avoidance and reports unreachable targets without fallback", () => {
    const initial = createFirstRoom();
    const neighbors = [{ x: 1, y: 2 }, { x: 2, y: 1 }, { x: 3, y: 2 }, { x: 2, y: 3 }];
    const world = { ...initial, zones: { ring: neighbors } };
    const blocked = applyAction(world, { kind: "move_to", targetId: "cube-a", avoidZoneIds: ["ring"] });
    expect(blocked.error).toContain("No legal route");
    expect(blocked.world).toBe(world);
    expect(applyAction(world, { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }).error).toBeNull();
  });
  it("never walks through occupied cells or outside the room", () => {
    const initial = createFirstRoom();
    const result = applyAction(initial, { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] });
    for (const frame of result.frames) {
      const p = frame.world.robot;
      expect(p.x >= 0 && p.x < 6 && p.y >= 0 && p.y < 6).toBe(true);
      expect(initial.cubes.some(c => c.cell && sameCell(c.cell, p))).toBe(false);
    }
  });
  it("refuses placement into an occupied dock", () => {
    const initial = createFirstRoom();
    const world = { ...initial, robot: { x: 3, y: 4 }, held: "cube-a",
      cubes: initial.cubes.map(c => ({ ...c, cell: c.id === "cube-a" ? null : { x: 4, y: 4 } })) };
    expect(applyAction(world, { kind: "place", destinationId: "dock-1" }).error).toBe("The dock is occupied.");
  });
  it("rejects carrying a second cube", () => {
    const initial = createFirstRoom();
    const world = { ...initial, robot: { x: 3, y: 2 }, held: "cube-a",
      cubes: initial.cubes.map(c => c.id === "cube-a" ? { ...c, cell: null } : c) };
    expect(applyAction(world, { kind: "pick_up", objectId: "cube-b" }).error).toContain("already carrying");
  });
  it("routes deterministically and rejects nonexistent targets", () => {
    const initial = createFirstRoom();
    expect(runPlan(initial, deliveryFixture)).toEqual(runPlan(initial, deliveryFixture));
    expect(applyAction(initial, { kind: "move_to", targetId: "missing", avoidZoneIds: [] }).error).not.toBeNull();
  });
});


describe("lesson 2 and 3 rooms", () => {
  const entered = (frames: readonly { world: { robot: { x: number; y: number } } }[]) =>
    frames.some(f => STRIP_CELLS.some(c => sameCell(c, f.world.robot)));
  const STRIP_CELLS = createStripRoom().zones[STRIP] ?? [];

  it("delivers in lesson 2 within the energy budget, around the strip only when asked", () => {
    const direct = runPlan(createStripRoom(), stripDelivery(false));
    expect(direct.error).toBeNull();
    expect(cubeOn(direct.world, "cube-a", "dock-1")).toBe(true);
    expect(entered(direct.frames)).toBe(true);
    const around = runPlan(createStripRoom(), stripDelivery(true));
    expect(around.error).toBeNull();
    expect(cubeOn(around.world, "cube-a", "dock-1")).toBe(true);
    expect(entered(around.frames)).toBe(false);
    expect(around.world.energy).toBeGreaterThan(0);
    expect(40 - around.world.energy).toBe(around.frames.length);
  });
  it("applies a supplied constraint to its own move only", () => {
    const result = runPlan(createStripRoom(), [
      { kind: "move_to", targetId: "dock-1", avoidZoneIds: [STRIP] },
      { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] },
    ]);
    const firstMove = applyAction(createStripRoom(), { kind: "move_to", targetId: "dock-1", avoidZoneIds: [STRIP] }).frames;
    expect(entered(firstMove)).toBe(false);
    expect(entered(result.frames.slice(firstMove.length))).toBe(true);
  });
  it("treats the strip as traversable floor, unlike a wall", () => {
    const room = createStripRoom();
    expect(room.walls).toEqual([]);
    const walled = { ...room, walls: STRIP_CELLS, zones: {} };
    const blocked = runPlan(walled, stripDelivery(false));
    expect(entered(blocked.frames)).toBe(false);
  });
  it("delivers in lesson 3 to either dock within the energy budget", () => {
    for (const dock of ["dock-1", "dock-2"]) {
      const result = runPlan(createCardRoom(), cardDelivery(dock));
      expect(result.error).toBeNull();
      expect(cubeOn(result.world, "cube-a", dock)).toBe(true);
      expect(result.world.energy).toBeGreaterThan(20);
    }
  });
});
