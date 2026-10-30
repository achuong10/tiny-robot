import { describe, expect, it } from "vitest";
import { applyAction, gateOpen, runPlan, sameCell } from "../src/domain/world.ts";
import type { World } from "../src/domain/world.ts";
import { authoredDelivery } from "../src/lessons/advanced.ts";
import { mechanicsFixtures } from "../scripts/mechanics-fixtures.ts";
import { puzzleFixtures } from "../scripts/puzzle-fixtures.ts";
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

describe("workshop equipment simulation", () => {
  it("requires simultaneous signals and retains a memory gate after its operator leaves", () => {
    const conjunction = puzzleFixtures[11]!; // level 42
    const first = runPlan(conjunction.lesson.info.create(), conjunction.stages[0]!).world;
    expect(gateOpen(first, first.gates![0]!)).toBe(false);
    const both = runPlan(first, conjunction.stages[1]!).world;
    expect(gateOpen(both, both.gates![0]!)).toBe(true);
    const removed = runPlan(both, [{ kind: "move_to", targetId: "cube-b", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-b" }]);
    expect(removed.error).toBeNull(); expect(gateOpen(removed.world, removed.world.gates![0]!)).toBe(false);
    const memory = puzzleFixtures[10]!; // level 41
    const activated = runPlan(memory.lesson.info.create(), memory.stages[0]!).world;
    const freed = runPlan(activated, authoredDelivery("cube-b", "dock-2"));
    expect(freed.error).toBeNull(); expect(freed.world.gates![0]!.latched).toBe(true);
    expect(gateOpen(freed.world, freed.world.gates![0]!)).toBe(true);
  });
  it("rejects an occupied transfer receiver atomically, including charging and latch effects", () => {
    const f = puzzleFixtures[22]!; // level 53, charged receiver initially occupied by C
    const held = runPlan(f.lesson.info.create(), authoredDelivery("cube-a", "dock-4").slice(0, -1)).world;
    const result = applyAction(held, { kind: "place", destinationId: "dock-4" });
    expect(result.error).toBe("The transfer receiver is occupied."); expect(result.world).toBe(held); expect(result.frames).toEqual([]);
    expect(result.world.docks.find(d => d.id === "dock-1")?.charge?.uses).toBe(1);
    let prepared = runPlan(f.lesson.info.create(), f.stages.slice(0, 2).flat()).world;
    prepared = runPlan(prepared, f.stages[2]!.slice(0, -1)).world;
    const arrived = applyAction(prepared, { kind: "place", destinationId: "dock-4" });
    expect(arrived.error).toBeNull(); expect(arrived.frames).toHaveLength(1);
    expect(arrived.world.robot).toEqual(prepared.robot); expect(arrived.world.held).toBeNull();
    expect(arrived.world.cubes.find(c => c.id === "cube-a")?.cell).toEqual(arrived.world.docks.find(d => d.id === "dock-1")!.cell);
    expect(arrived.world.energy).toBe(prepared.energy - 1 + 16);
    expect(arrived.world.docks.find(d => d.id === "dock-1")?.charge?.uses).toBe(0);
    const wrongReceiver = { ...prepared, docks: prepared.docks.map(d => d.id === "dock-1" ? { ...d, accepts: ["cube-b"] } : d) };
    expect(applyAction(wrongReceiver, { kind: "place", destinationId: "dock-4" }).world).toBe(wrongReceiver);
  });
  it("activates a conjunction memory gate on remote arrival without leaving a cube at the sender", () => {
    const f = puzzleFixtures[28]!; // level 59
    const before = runPlan(f.lesson.info.create(), f.stages.slice(0, 2).flat()).world;
    expect(gateOpen(before, before.gates![0]!)).toBe(false);
    const result = runPlan(before, f.stages[2]!);
    expect(result.error).toBeNull(); expect(result.world.gates![0]!.latched).toBe(true);
    expect(cubeOn(result.world, "cube-c", "dock-5")).toBe(true);
    expect(cubeOn(result.world, "cube-c", "dock-4")).toBe(false);
  });
  it("honors directional entry even when a shorter approach exists, while allowing exits", () => {
    const w: World = { size: 6, robot: { x: 1, y: 0 }, held: null, energy: 20, cubes: [],
      docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 1, y: 2 } }, { id: "dock-2", label: "Dock 2", cell: { x: 4, y: 1 } }],
      walls: [{ x: 0, y: 2 }, { x: 2, y: 2 }, { x: 1, y: 3 }], zones: {}, lanes: [{ cell: { x: 1, y: 1 }, direction: "east" }] };
    const result = applyAction(w, { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] });
    expect(result.error).toBeNull(); expect(result.frames.map(f => f.world.robot)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]);
    const exit = applyAction(result.world, { kind: "move_to", targetId: "dock-2", avoidZoneIds: [] });
    expect(exit.error).toBeNull(); expect(exit.frames.length).toBeGreaterThan(0);
  });
  it("blocks a closed gate, opens it only on plate placement, and closes it on pickup", () => {
    const w = mechanicsFixtures[0]!.lesson.info.create(), gate = w.gates![0]!;
    expect(gateOpen(w, gate)).toBe(false);
    expect(runPlan(w, authoredDelivery("cube-a", "dock-1")).error).toBe("No legal route to the target.");
    const r = runPlan(w, authoredDelivery("cube-b", "dock-3"));
    expect(r.error).toBeNull(); expect(gateOpen(r.world, gate)).toBe(true);
    expect(r.frames.slice(0, -1).every(f => !gateOpen(f.world, gate))).toBe(true);
    expect(runPlan(r.world, authoredDelivery("cube-a", "dock-1")).error).toBeNull();
    const off = runPlan(r.world, [{ kind: "move_to", targetId: "cube-b", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-b" }]);
    expect(gateOpen(off.world, gate)).toBe(false);
    expect(gateOpen(w, gate)).toBe(false);
  });
  it("keeps independently linked gates separate and refuses closing on the robot", () => {
    const initial = mechanicsFixtures[6]!.lesson.info.create();
    const first = runPlan(initial, mechanicsFixtures[6]!.stages[0]!).world;
    expect(first.gates!.map(g => gateOpen(first, g))).toEqual([true, false]);
    const w: World = { size: 6, robot: { x: 1, y: 1 }, energy: 10, held: null, walls: [], zones: {},
      cubes: [{ id: "cube-a", label: "A", cell: { x: 1, y: 2 } }], docks: [{ id: "dock-1", label: "Plate", cell: { x: 1, y: 2 } }],
      gates: [{ id: "gate-1", label: "Gate", cell: { x: 1, y: 1 }, plateId: "dock-1" }] };
    const blocked = applyAction(w, { kind: "pick_up", objectId: "cube-a" });
    expect(blocked.error).toContain("doorway"); expect(blocked.world).toBe(w); expect(blocked.frames).toEqual([]);
  });
  it("charges only on placement, consumes a use, and never charges twice from a spent dock", () => {
    const initial = mechanicsFixtures[3]!.lesson.info.create();
    const stage = mechanicsFixtures[3]!.stages[0]!;
    const before = runPlan(initial, stage.slice(0, -1));
    expect(before.world.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(1);
    const placed = applyAction(before.world, stage.at(-1)!);
    expect(placed.world.energy).toBe(before.world.energy - 1 + 20);
    expect(placed.world.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(0);
    expect(initial.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(1);
    const pick = applyAction(placed.world, { kind: "pick_up", objectId: "cube-c" });
    const again = applyAction(pick.world, { kind: "place", destinationId: "dock-4" });
    expect(again.world.energy).toBe(pick.world.energy - 1);
    expect(again.world.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(0);
    expect(applyAction({ ...before.world, energy: 0 }, stage.at(-1)!).error).toBe("Out of energy.");
    expect(applyAction({ ...before.world, energy: 1 }, stage.at(-1)!).world.energy).toBe(20);
  });
  it("charges heavy carrying steps at two energy without permitting a partial unpaid step", () => {
    const initial = mechanicsFixtures[4]!.lesson.info.create();
    const held = runPlan(initial, authoredDelivery("cube-a", "dock-1").slice(0, 2)).world;
    expect(held.held).toBe("cube-a");
    const result = applyAction({ ...held, energy: 3 }, { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] });
    expect(result.frames).toHaveLength(1); expect(result.world.energy).toBe(1); expect(result.error).toBe("Out of energy.");
    expect(result.world.robot).toEqual(result.frames[0]!.world.robot);
    const empty = applyAction({ ...initial, energy: 3 }, { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] });
    expect(empty.frames).toHaveLength(3); expect(empty.world.energy).toBe(0);
  });
});
