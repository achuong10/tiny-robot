import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { noFacts } from "../src/application/facts.ts";
import { runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { authoredDelivery, combinedChallenge, contextRule, coordinatedDelivery, pairedDelivery } from "../src/lessons/advanced.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { observe } from "../src/lessons/observation.ts";
import { buildRequest } from "../src/inference/request.ts";
import { LIMITS } from "../src/inference/contract.ts";

const fresh = (l: Lesson) => createAttempt(l.info.create(), l.info.zoneDescriptions, "test");
const turn = (s: Attempt, actions: readonly Action[]): Attempt => {
  s = reduce(s, { type: "run", instruction: "Authored test instruction.", requestId: `r${s.turns}` });
  s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Authored test plan.", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
};
const judge = (l: Lesson, s: Attempt) => l.evaluator.evaluate(s.world, s.facts);
const feedback = (l: Lesson, s: Attempt) => l.feedback(s, judge(l, s));

describe("levels 4–6", () => {
  it("keeps private context and cube-to-dock assignments outside observations and generic requests", () => {
    for (const l of [contextRule, coordinatedDelivery, combinedChallenge]) {
      const observation = observe(l.info.create(), l.info.zoneDescriptions);
      const request = JSON.stringify(buildRequest({ observation, instruction: l.info.suggestion, transcript: [] }));
      expect(request).not.toContain(l.info.goal);
      expect(request).not.toContain("returns");
      expect(request).not.toContain("dispatches");
      expect(request).not.toContain("goalDeliveries");
      expect(request).not.toContain("evaluator");
      expect(observation.energy).toBe(l.info.create().energy);
      expect(Object.keys(observation).sort()).toEqual(["gridSize", "robot", "energy", "cubes", "docks", "walls", "zones"].sort());
    }
  });

  it("judges level 4 by the workshop rule without requiring or inventing a clarification", () => {
    const right = turn(fresh(contextRule), authoredDelivery("cube-a", "dock-2"));
    expect(judge(contextRule, right)).toEqual({ delivered: true, route: null, asked: false, met: true });
    expect(feedback(contextRule, right)?.result).toContain("matching the workshop rule");
    const wrong = turn(fresh(contextRule), authoredDelivery("cube-a", "dock-1"));
    expect(judge(contextRule, wrong).met).toBe(false);
    expect(feedback(contextRule, wrong)?.result).toContain("Red cube A still needs Dock 2");
    expect(feedback(contextRule, wrong)?.next).toContain("A clear instruction can still produce an incorrect result");
    const repaired = turn(wrong, authoredDelivery("cube-a", "dock-2"));
    expect(judge(contextRule, repaired).met).toBe(true);
  });

  it("allows the player to supply context in an actual clarification reply", () => {
    let s = reduce(fresh(contextRule), { type: "run", instruction: contextRule.info.suggestion, requestId: "ask" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "clarify", question: "What is the workshop rule?", optionIds: [] }) });
    s = reduce(s, { type: "answer", text: "Red cubes are returns for Dock 2; blue cubes are dispatches for Dock 1.", requestId: "answer" });
    expect(JSON.stringify(pendingRequest(s))).toContain("Red cubes are returns for Dock 2");
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Deliver the red return.", actions: authoredDelivery("cube-a", "dock-2") }) });
    while (s.phase === "executing") s = reduce(s, { type: "advance" });
    expect(judge(contextRule, s)).toMatchObject({ met: true, asked: true });
    expect(s.turns).toBe(1);
  });

  it("requires both correct assignments, allowing progress over multiple turns", () => {
    let s = turn(fresh(coordinatedDelivery), authoredDelivery("cube-a", "dock-2"));
    expect(judge(coordinatedDelivery, s)).toMatchObject({ delivered: false, met: false });
    expect(feedback(coordinatedDelivery, s)?.result).toBe("1 of 2 deliveries complete. Blue cube B still needs Dock 1.");
    const blue = authoredDelivery("cube-b", "dock-1");
    s = turn(s, blue.slice(0, 2));
    expect(s.world.held).toBe("cube-b");
    expect(judge(coordinatedDelivery, s).met).toBe(false);
    s = turn(s, blue.slice(2));
    expect(judge(coordinatedDelivery, s)).toEqual({ delivered: true, route: null, asked: false, met: true });
    expect(s.turns).toBe(3);
    const swapped = turn(fresh(coordinatedDelivery), [...authoredDelivery("cube-a", "dock-1"), ...authoredDelivery("cube-b", "dock-2")]);
    expect(swapped.outcome).toEqual({ kind: "executed", error: null });
    expect(judge(coordinatedDelivery, swapped).met).toBe(false);
    const extraPlacement = turn(fresh(coordinatedDelivery), [...pairedDelivery(), { kind: "place", destinationId: "dock-2" }]);
    expect(judge(coordinatedDelivery, extraPlacement).met).toBe(true);
    expect(feedback(coordinatedDelivery, extraPlacement)?.problem).toContain("The robot is not carrying a cube");
    expect(feedback(coordinatedDelivery, swapped)?.next).toContain("no spare dock");
    expect(feedback(coordinatedDelivery, swapped)?.next).toContain("Reset");
    const stuckHolding = turn(fresh(coordinatedDelivery), [...authoredDelivery("cube-a", "dock-1"), ...authoredDelivery("cube-b", "dock-2").slice(0, 2)]);
    expect(feedback(coordinatedDelivery, stuckHolding)?.next).toContain("Reset");
    const blockedReturn = turn(fresh(contextRule), [...authoredDelivery("cube-b", "dock-2"), ...authoredDelivery("cube-a", "dock-2").slice(0, 2)]);
    expect(feedback(contextRule, blockedReturn)?.next).toContain("Reset");
    const recoverable = turn(fresh(contextRule), authoredDelivery("cube-b", "dock-2"));
    expect(feedback(contextRule, recoverable)?.next).toContain("Your next instruction continues");
  });

  it("allows either order in level 5 but makes order consequential within level 6's energy budget", () => {
    for (const blueFirst of [false, true]) {
      expect(judge(coordinatedDelivery, turn(fresh(coordinatedDelivery), pairedDelivery(false, blueFirst))).met).toBe(true);
    }
    const actions = pairedDelivery(true);
    expect(actions.length).toBeLessThanOrEqual(LIMITS.actions);
    const s = turn(fresh(combinedChallenge), actions);
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    expect(s.world.energy).toBe(2);
    expect(judge(combinedChallenge, s)).toEqual({ delivered: true, route: "kept", asked: false, met: true });
    const exact = runPlan({ ...combinedChallenge.info.create(), energy: 22 }, actions);
    expect(exact.error).toBeNull();
    expect(exact.world.energy).toBe(0);
    expect(combinedChallenge.evaluator.evaluate(exact.world, noFacts).met).toBe(true);
    const reverse = pairedDelivery(true, true);
    const generous = runPlan({ ...combinedChallenge.info.create(), energy: 40 }, reverse);
    expect(generous.error).toBeNull();
    expect(generous.world.energy).toBe(12);
    const exhausted = turn(fresh(combinedChallenge), reverse);
    expect(exhausted.outcome).toEqual({ kind: "executed", error: "Out of energy." });
    expect(judge(combinedChallenge, exhausted).met).toBe(false);
    expect(feedback(combinedChallenge, exhausted)?.next).toContain("Red cube A first");
    const reset = reduce(exhausted, { type: "reset" });
    expect(reset.world).toEqual(combinedChallenge.info.create());
    expect(reset.turns).toBe(0);
    expect(reset.facts).toEqual(noFacts);
  });

  it("retains a level 6 crossing across turns and never silently supplies avoidance", () => {
    let s = turn(fresh(combinedChallenge), authoredDelivery("cube-a", "dock-2"));
    expect(s.facts.enteredZoneIds).toContain("marked-strip");
    expect(s.facts.avoidRequestedZoneIds).toEqual([]);
    s = turn(s, authoredDelivery("cube-b", "dock-1", ["marked-strip"]));
    expect(judge(combinedChallenge, s)).toEqual({ delivered: true, route: "missed", asked: false, met: false });
    expect(feedback(combinedChallenge, s)?.next).toContain("Reset");
    expect(reduce(s, { type: "reset" }).facts).toEqual(noFacts);
  });

  it("does not count a merely proposed crossing or delivery as committed evidence", () => {
    let s = reduce(fresh(combinedChallenge), { type: "run", instruction: "Deliver both", requestId: "r" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Deliver both", actions: pairedDelivery() }) });
    s = reduce(s, { type: "stop" });
    expect(s.world).toEqual(combinedChallenge.info.create());
    expect(judge(combinedChallenge, s)).toEqual({ delivered: false, route: "kept", asked: false, met: false });
    expect(feedback(combinedChallenge, s)?.result).toContain("Stopped before the robot acted");
  });
});
