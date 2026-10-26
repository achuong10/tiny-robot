import { describe, expect, it } from "vitest";
import { createAttempt, reduce } from "../src/application/attempt.ts";
import type { Attempt, AttemptEvent } from "../src/application/attempt.ts";
import { turnScore } from "../src/application/score.ts";
import { createFirstRoom, FIRST_LESSON, turnFeedback } from "../src/lessons/first-room.ts";
import { buildRequest } from "../src/inference/request.ts";
import { observe } from "../src/lessons/observation.ts";

const plan = (cube: string, steps = 4) => JSON.stringify({ kind: "plan", interpretation: `Deliver ${cube}.`, actions: [
  { kind: "move_to", targetId: cube, avoidZoneIds: [] }, { kind: "pick_up", objectId: cube },
  { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" },
].slice(0, steps) });
const apply = (s: Attempt, ...events: AttemptEvent[]) => events.reduce(reduce, s);
const turn = (s: Attempt, raw: string, n: number) => {
  s = reduce(s, { type: "run", instruction: "Bring the cube to the dock.", requestId: `r${n}` });
  if (!s.pending) throw new Error("no pending request");
  s = reduce(s, { type: "reply", ticket: s.pending, raw });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
};
const fresh = () => createAttempt(createFirstRoom(), {}, "m1");

describe("score", () => {
  it("follows the P3 formula and scales by multiplier", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(t => turnScore(t, 1))).toEqual([1000, 800, 600, 400, 200, 100, 100]);
    expect(turnScore(2, 1.5)).toBe(1200);
    expect(turnScore(0, 1)).toBe(0);
  });
});

describe("lesson 1 feedback", () => {
  it("reports a met goal without claiming why", () => {
    const f = turnFeedback(turn(fresh(), plan("cube-a"), 1));
    expect(f).toEqual({ result: "Red cube A is on Dock 1. Goal met.", problem: null, next: null });
  });
  it("states that Blue cube B on the dock makes the goal unreachable until Reset", () => {
    const f = turnFeedback(turn(fresh(), plan("cube-b"), 1));
    expect(f?.result).toBe("Blue cube B is on Dock 1. The goal needs Red cube A there.");
    expect(f?.next).toContain("Reset");
    expect(f?.next).toContain("Did your instruction or clarification reply identify which cube?");
  });
  it("continues partial progress into the next turn", () => {
    let s = turn(fresh(), plan("cube-a", 2), 1);
    expect(turnFeedback(s)?.result).toBe("The robot is holding Red cube A. It is not on Dock 1 yet.");
    s = turn(s, JSON.stringify({ kind: "plan", interpretation: "Finish.", actions: [
      { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" }] }), 2);
    expect(s.turns).toBe(2);
    expect(turnFeedback(s)?.result).toBe("Red cube A is on Dock 1. Goal met.");
  });
  it("separates an execution problem from the result", () => {
    const raw = JSON.stringify({ kind: "plan", interpretation: "Pick up.", actions: [{ kind: "pick_up", objectId: "cube-a" }] });
    const f = turnFeedback(turn(fresh(), raw, 1));
    expect(f?.problem).toBe("The plan could not start: Pickup requires cardinal adjacency.");
  });
  it("explains a valid move that leaves the room unchanged", () => {
    let s = turn(fresh(), plan("cube-a", 3), 1);
    const before = s.world;
    s = turn(s, JSON.stringify({ kind: "plan", interpretation: "Approach the dock.", actions: [
      { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }] }), 2);
    expect(s.world).toEqual(before);
    expect(s.plan?.frames).toHaveLength(0);
    expect(s.turns).toBe(2);
    const feedback = turnFeedback(s);
    expect(feedback?.problem).toBe("The plan made no changes to the room.");
    expect(feedback?.next).toContain("stays held until it is placed");
    expect(feedback?.result).toContain("holding Red cube A");
  });
  it("reports inability, invalid output and stop without changing the room", () => {
    const declined = turn(fresh(), JSON.stringify({ kind: "cannot_complete", reason: "No stacking." }), 1);
    expect(turnFeedback(declined)?.result).toContain("No stacking.");
    const invalid = turn(fresh(), "{", 1);
    expect(turnFeedback(invalid)?.problem).toBe("Reply is not complete JSON.");
    expect(invalid.world).toBe(invalid.initial);
    const stopped = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" }, { type: "stop" });
    expect(turnFeedback(stopped)?.result).toBe("Stopped before the robot acted. Nothing in the room changed.");
  });
  it("keeps the player goal out of the model request", () => {
    const built = JSON.stringify(buildRequest({ observation: observe(createFirstRoom(), {}), instruction: FIRST_LESSON.suggestion, transcript: [] }));
    expect(built).not.toContain(FIRST_LESSON.goal);
  });
});
