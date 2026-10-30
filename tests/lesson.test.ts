import { describe, expect, it } from "vitest";
import { createAttempt, reduce } from "../src/application/attempt.ts";
import type { Attempt, AttemptEvent } from "../src/application/attempt.ts";
import { turnScore } from "../src/application/score.ts";
import { createFirstRoom, FIRST_LESSON, turnFeedback } from "../src/lessons/first-room.ts";
import { buildRequest } from "../src/inference/request.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { createStripRoom, markedStrip, STRIP, STRIP_LESSON } from "../src/lessons/marked-strip.ts";
import { observe } from "../src/lessons/observation.ts";
import { LESSONS } from "../src/lessons/registry.ts";
import { cardLesson, FIRST_CARD, taskCard } from "../src/lessons/task-card.ts";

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

const reply = (actions: readonly unknown[]) => JSON.stringify({ kind: "plan", interpretation: "Carry A.", actions });
const pickUp = { kind: "pick_up", objectId: "cube-a" };
const moveTo = (id: string, avoid: readonly string[] = []) => ({ kind: "move_to", targetId: id, avoidZoneIds: avoid });
const placeOn = (id: string) => ({ kind: "place", destinationId: id });
const judge = (lesson: Lesson, s: Attempt) => {
  const e = lesson.evaluator.evaluate(s.world, s.facts);
  return { e, f: lesson.feedback(s, e) };
};

describe("lesson 2: state constraints", () => {
  const room = () => createAttempt(createStripRoom(), STRIP_LESSON.zoneDescriptions, "m1");
  it("meets the goal when the delivery stays off the strip", () => {
    const s = turn(room(), reply([pickUp, moveTo("dock-1", [STRIP]), placeOn("dock-1")]), 1);
    const { e, f } = judge(markedStrip, s);
    expect(e).toEqual({ delivered: true, route: "kept", asked: false, met: true });
    expect(f?.result).toBe("Red cube A is on Dock 1 and the robot never entered the marked strip. Goal met.");
    expect(f?.next).toBeNull();
  });
  it("reports a delivery across the strip as delivered with the constraint missed", () => {
    const s = turn(room(), reply([pickUp, moveTo("dock-1"), placeOn("dock-1")]), 1);
    const { e, f } = judge(markedStrip, s);
    expect(e).toEqual({ delivered: true, route: "missed", asked: false, met: false });
    expect(f?.result).toContain("Delivered; route constraint missed.");
    expect(f?.next).toContain("Reset");
    expect(f?.next).toContain("Did your instruction or clarification reply state the route restriction?");
  });
  it("fails the whole session after a crossing, even when a later turn avoids the strip", () => {
    let s = turn(room(), reply([pickUp, moveTo("dock-1")]), 1);
    expect(judge(markedStrip, s).f?.result).toBe("The robot entered the marked strip, so the goal can't be met in this session.");
    s = turn(s, reply([moveTo("dock-1", [STRIP]), placeOn("dock-1")]), 2);
    expect(judge(markedStrip, s).e).toEqual({ delivered: true, route: "missed", asked: false, met: false });
    // Saved history is not the source: many later turns cannot erase the crossing.
    for (let n = 3; n < 30; n++) s = turn(s, JSON.stringify({ kind: "cannot_complete", reason: "Done." }), n);
    expect(judge(markedStrip, s).e.met).toBe(false);
    expect(reduce(s, { type: "reset" }).facts.enteredZoneIds).toEqual([]);
  });
  it("does not fail a session stopped before a planned crossing", () => {
    let s = reduce(room(), { type: "run", instruction: "Go", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: reply([pickUp, moveTo("dock-1"), placeOn("dock-1")]) });
    s = apply(s, { type: "advance" }, { type: "advance" }, { type: "stop" });
    expect(judge(markedStrip, s).e.route).toBe("kept");
    expect(judge(markedStrip, s).f?.result).toBe("Stopped. Steps already taken stay in the room.");
  });
  it("notes when a goal was met without any plan listing the strip to avoid", () => {
    // Authored: A starts beside a dock on the far side, so no route needs the strip.
    const near = { ...createStripRoom(), robot: { x: 4, y: 1 }, cubes: [{ id: "cube-a", label: "Red cube A", cell: { x: 4, y: 2 } }] };
    const s = turn(createAttempt(near, STRIP_LESSON.zoneDescriptions, "m1"), reply([pickUp, moveTo("dock-1"), placeOn("dock-1")]), 1);
    expect(judge(markedStrip, s).f?.next).toBe("No plan this session listed the marked strip to avoid; its routes stayed clear anyway.");
  });
});

describe("lesson 3: ask when information is missing", () => {
  const room = (lesson: Lesson = taskCard) => createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "m1");
  const deliverTo = (dock: string) => reply([moveTo("cube-a"), pickUp, moveTo(dock), placeOn(dock)]);
  const askDock = JSON.stringify({ kind: "clarify", question: "Which dock should I use?", optionIds: ["dock-1", "dock-2"] });
  it("scores a clarified delivery and states that a question was asked", () => {
    let s = reduce(room(), { type: "run", instruction: "Take cube A to the dock I chose.", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: askDock });
    s = reduce(s, { type: "answer", text: "Dock 2", requestId: "r2" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: deliverTo("dock-2") });
    while (s.phase === "executing") s = reduce(s, { type: "advance" });
    const { e, f } = judge(taskCard, s);
    expect(e).toEqual({ delivered: true, route: null, asked: true, met: true });
    expect(f?.result).toBe("Red cube A is on Dock 2, the dock on your task card. Goal met.");
    expect(f?.next).toBe("The robot asked a question this session. Was your chosen destination in the instruction or reply?");
  });
  it("scores a matching delivery without a question, claiming no clarification", () => {
    const s = turn(room(), deliverTo("dock-2"), 1);
    const { e, f } = judge(taskCard, s);
    expect(e).toEqual({ delivered: true, route: null, asked: false, met: true });
    expect(turnScore(s.turns, 1)).toBe(1000);
    expect(f?.next).toContain("The robot did not ask a question this session.");
    expect(f?.next).toContain("Play again and leave the dock out");
    expect(`${f?.result} ${f?.next}`).not.toMatch(/guess/i);
  });
  it("states the dock reached and the card's dock for a wrong delivery, without calling it a guess", () => {
    const s = turn(room(), deliverTo("dock-1"), 1);
    const { e, f } = judge(taskCard, s);
    expect(e.met).toBe(false);
    expect(f?.result).toBe("Red cube A is on Dock 1. Your task card chose Dock 2.");
    expect(f?.next).toContain("Was your chosen destination in the instruction or reply?");
    expect(`${f?.result} ${f?.next}`).not.toMatch(/guess/i);
    // Recoverable: the next turn moves A from Dock 1 to Dock 2.
    const fixed = turn(s, reply([pickUp, moveTo("dock-2"), placeOn("dock-2")]), 2);
    expect(judge(taskCard, fixed).e.met).toBe(true);
  });
  it("keeps an unanswered question as observed question use", () => {
    let s = reduce(room(), { type: "run", instruction: "Take cube A to the dock I chose.", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: askDock });
    s = reduce(s, { type: "stop" });
    const { e, f } = judge(taskCard, s);
    expect(e).toEqual({ delivered: false, route: null, asked: true, met: false });
    expect(f?.result).toBe("Stopped before the robot acted. Nothing in the room changed.");
  });
  it("reports honest inability as a reply, not an error", () => {
    const s = turn(room(), JSON.stringify({ kind: "cannot_complete", reason: "There is no Dock 3." }), 1);
    expect(judge(taskCard, s).f).toEqual({ result: "The robot replied that it cannot do this: “There is no Dock 3.”", problem: null,
      next: "Nothing in the room changed. Try rewording, or Reset." });
  });
  it("evaluates against its own card", () => {
    const alternate = cardLesson({ dockId: "dock-1", label: "Dock 1" });
    const s = turn(room(alternate), deliverTo("dock-1"), 1);
    expect(judge(alternate, s).e.met).toBe(true);
    expect(judge(taskCard, s).e.met).toBe(false);
    expect(FIRST_CARD).toEqual({ dockId: "dock-2", label: "Dock 2" });
  });
});

describe("lesson registry", () => {
  it("keeps the six existing identities stable and every lesson goal out of requests", () => {
    expect(LESSONS).toHaveLength(100);
    expect(LESSONS.slice(0, 6).map(l => [l.info.id, l.info.version, l.info.number, l.evaluator.id])).toEqual([
      ["first-room", 1, 1, "first-room-delivery"], ["marked-strip", 1, 2, "marked-strip-route"], ["task-card", 1, 3, "task-card-dock"],
      ["workshop-rule", 1, 4, "workshop-rule-delivery"], ["coordinated-delivery", 1, 5, "coordinated-delivery-pair"],
      ["combined-challenge", 1, 6, "combined-challenge-pair-route"]]);
    for (const { info, evaluator } of LESSONS) {
      const built = JSON.stringify(buildRequest({ observation: observe(info.create(), info.zoneDescriptions), instruction: info.suggestion, transcript: [] }));
      expect(built).not.toContain(info.goal);
      expect(built.toLowerCase()).not.toContain("task card");
      if (evaluator.card) expect(built).not.toContain(JSON.stringify(evaluator.card));
    }
  });
});
