import { describe, expect, it } from "vitest";
import { runPlan } from "../src/domain/world.ts";
import { createFirstRoom, scriptedDelivery } from "../src/lessons/first-room.ts";
import { createStripRoom, stripDelivery } from "../src/lessons/marked-strip.ts";
import { cardDelivery, createCardRoom } from "../src/lessons/task-card.ts";
import { MOTION, depth, layoutKey, poseAt, restPose, stepBetween, timing } from "../src/rendering/motion.ts";

const room = createFirstRoom();
const deliveries = ["cube-a", "cube-b"].map(id => ({ id, frames: runPlan(room, scriptedDelivery(id)).frames }));

describe("renderer transitions", () => {
  it("reads every committed scripted microstep as one animatable step", () => {
    for (const { frames } of deliveries) {
      const worlds = [room, ...frames.map(f => f.world)];
      const kinds = worlds.slice(1).map((next, i) => stepBetween(worlds[i] ?? room, next)?.kind);
      expect(kinds).not.toContain(undefined);
      expect(kinds.filter(k => k === "pickup")).toHaveLength(1);
      expect(kinds.at(-1)).toBe("place");
    }
  });

  it("starts and ends each step exactly on the committed poses", () => {
    for (const { frames } of deliveries) {
      const worlds = [room, ...frames.map(f => f.world)];
      worlds.slice(1).forEach((next, i) => {
        const prev = worlds[i] ?? room, step = stepBetween(prev, next);
        if (!step) throw new Error("expected a step");
        expect(poseAt(prev, step, 0)).toEqual(restPose(prev, step.facing));
        expect(poseAt(prev, step, 1)).toEqual(restPose(next, step.facing));
      });
    }
  });

  it("snaps instead of animating jumps such as reset", () => {
    const last = deliveries[0]?.frames.at(-1)?.world;
    if (!last) throw new Error("expected frames");
    expect(stepBetween(last, room)).toBeNull();
    expect(stepBetween(room, { ...room, robot: { x: 2, y: 1 }, held: "cube-a" })).toBeNull();
  });

  it("puts the robot behind cube A after the first move, then faces it to pick up", () => {
    const frames = deliveries[0]?.frames ?? [];
    const moved = frames[0]?.world;
    if (!moved) throw new Error("expected a move");
    expect(depth(moved.robot.x + 0.5, moved.robot.y + 0.5)).toBeLessThan(depth(2.5, 2.5));
    expect(stepBetween(moved, frames[1]?.world ?? moved)).toMatchObject({ kind: "pickup", facing: "south" });
  });

  it("keeps motion inside the design ranges and honours reduced motion and speed", () => {
    const n = MOTION.normal;
    expect(n.turn).toBeGreaterThanOrEqual(100); expect(n.turn).toBeLessThanOrEqual(180);
    expect(n.move).toBeGreaterThanOrEqual(180); expect(n.move).toBeLessThanOrEqual(300);
    for (const t of [n.pickup, n.place]) { expect(t).toBeGreaterThanOrEqual(250); expect(t).toBeLessThanOrEqual(400); }
    expect(n.success).toBeLessThan(1000);
    const step = stepBetween(room, deliveries[0]?.frames[0]?.world ?? room);
    if (!step) throw new Error("expected a step");
    expect(timing(step, "west", false, 1)).toEqual({ turn: n.turn, action: n.move });
    expect(timing(step, "west", false, 2)).toEqual({ turn: n.turn / 2, action: n.move / 2 });
    expect(timing(step, "west", true, 1).turn).toBe(0);
    expect(timing(step, step.facing, false, 1).turn).toBe(0);
  });
});

describe("room layouts", () => {
  const traces = [
    { room: createStripRoom(), plans: [stripDelivery(false), stripDelivery(true)] },
    { room: createCardRoom(), plans: [cardDelivery("dock-1"), cardDelivery("dock-2")] },
  ];
  it("animates every committed step of the lesson 2 and 3 deliveries within one layout", () => {
    for (const { room: start, plans } of traces) for (const plan of plans) {
      const worlds = [start, ...runPlan(start, plan).frames.map(f => f.world)];
      expect(worlds.slice(1).map((next, i) => stepBetween(worlds[i] ?? start, next)?.kind)).not.toContain(undefined);
      expect(new Set(worlds.map(layoutKey)).size).toBe(1);
    }
  });
  it("gives each lesson a distinct layout so switching rebuilds the scene", () => {
    const keys = [createFirstRoom(), createStripRoom(), createCardRoom()].map(layoutKey);
    expect(new Set(keys).size).toBe(3);
    // A switch is never read as one animatable step.
    expect(stepBetween(createFirstRoom(), createCardRoom())).toBeNull();
  });
});
