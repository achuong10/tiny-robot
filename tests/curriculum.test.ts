import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { comparable, comparisonLesson } from "../src/application/comparison.ts";
import { afterStep, noFacts } from "../src/application/facts.ts";
import { turnScore } from "../src/application/score.ts";
import { runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { DECODING, LIMITS } from "../src/inference/contract.ts";
import { CURRICULUM } from "../src/lessons/curriculum.ts";
import { LESSONS, savedEvaluator, savedLesson } from "../src/lessons/registry.ts";
import { layoutKey, stepBetween } from "../src/rendering/motion.ts";
import { evidenceTurn, parseSessions, replayFrames } from "../src/storage/records.ts";
import { curriculumFixtures } from "../scripts/curriculum-fixtures.ts";

function turn(s: Attempt, actions: readonly Action[]): Attempt {
  s = reduce(s, { type: "run", instruction: "Authored test plan; not real inference.", requestId: `t${s.turns}` });
  s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Test staging.", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
}
const fresh = (i: number) => { const l = CURRICULUM[i]!; return createAttempt(l.info.create(), l.info.zoneDescriptions, "test"); };

describe("levels 7–20", () => {
  it("registers exactly fourteen more levels with unique, stable save identities", () => {
    expect(LESSONS.slice(0, 20).map(l => l.info.number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(CURRICULUM.map(l => l.info.id)).toEqual(["two-restrictions", "energy-reserve", "occupied-destination", "buffer-swap", "three-deliveries", "dispatch-manifest", "preserve-progress", "blocked-aisle", "three-way-rotation", "loaded-handoff", "restricted-rotation", "rotation-reserve", "reverse-manifest", "final-dispatch"]);
    expect(new Set(LESSONS.map(l => l.evaluator.id)).size).toBe(LESSONS.length);
    expect(new Set(LESSONS.map(l => l.info.id)).size).toBe(LESSONS.length);
    for (const l of CURRICULUM) {
      expect(savedLesson(l.info.id, 1)).toBe(l.info);
      expect(savedEvaluator(l.evaluator.id, 1, null)).toBe(l.evaluator);
      expect(savedEvaluator(l.evaluator.id, 2, null)).toBeUndefined();
      expect(l.evaluator.evaluate(l.info.create(), noFacts).met).toBe(false);
    }
  });

  for (const [i, { lesson: l, stages }] of curriculumFixtures.entries()) {
    it(`solves ${l.info.number} through real reducer turns, saves, replay and renderer steps`, () => {
      let s = fresh(i);
      for (const actions of stages) {
        expect(actions.length).toBeLessThanOrEqual(LIMITS.actions);
        const before = s.world;
        s = turn(s, actions);
        expect(s.outcome).toEqual({ kind: "executed", error: null });
        let previous = before;
        for (const frame of s.plan!.frames.slice(0, s.cursor)) {
          expect(stepBetween(previous, frame.world), frame.description).not.toBeNull();
          expect(layoutKey(frame.world)).toBe(layoutKey(before));
          previous = frame.world;
        }
        const evaluation = l.evaluator.evaluate(s.world, s.facts);
        const record = evidenceTurn({ ...s, outcome: s.outcome! }, l, {
          id: `l${l.info.number}-t${s.turns}`, sessionId: "session", at: "2026-10-30T00:00:00Z", timings: [],
          model: { id: "test", name: "Test", sha256: "test", backend: "cpu", runtimeBuild: "test", multiplier: 1 },
          score: evaluation.met ? turnScore(s.turns, 1) : null,
          settings: { temperature: 1, topP: 0.95, topK: 64, minP: 0.05, contextTokens: 4096, maxOutputTokens: 768, thinking: false, decoding: DECODING },
        });
        const loaded = parseSessions(JSON.stringify({ version: 2, turns: [record] }));
        expect(loaded.notice).toBeNull();
        expect(loaded.value.turns).toEqual([record]);
        expect(replayFrames(record)).toEqual(s.plan!.frames.slice(0, s.cursor));
        if (!comparable(record)) throw new Error("Expected comparable record");
        expect(comparisonLesson(record).evaluator.evaluate(s.world, s.facts)).toEqual(evaluation);
        const fake = { ...record, met: !record.met };
        expect(parseSessions(JSON.stringify({ version: 2, turns: [fake] })).value.turns).toEqual([]);
      }
      expect(l.evaluator.evaluate(s.world, s.facts).met).toBe(true);
      expect(l.feedback(s, l.evaluator.evaluate(s.world, s.facts))?.next).toBeNull();
      const reset = reduce(s, { type: "reset" });
      expect(reset.world).toEqual(l.info.create());
      expect(reset.facts).toEqual(noFacts);
      expect(reset.turns).toBe(0);
    });

    it(`rejects incomplete and swapped deliveries in ${l.info.number}`, () => {
      const s = turn(fresh(i), stages[0]!);
      expect(l.evaluator.evaluate(s.world, s.facts).met).toBe(false);
      const solved = runPlan(l.info.create(), stages.flat()).world;
      const a = solved.cubes[0]!, b = solved.cubes[1]!;
      const swapped = { ...solved, cubes: solved.cubes.map(c => c.id === a.id ? { ...c, cell: b.cell } : c.id === b.id ? { ...c, cell: a.cell } : c) };
      expect(l.evaluator.evaluate(swapped, noFacts).met).toBe(false);
    });

    it(`keeps ${l.info.number}'s private goal, mappings and reserve outside model input`, () => {
      const s = reduce(fresh(i), { type: "run", instruction: l.info.suggestion, requestId: "r" });
      const request = JSON.stringify(pendingRequest(s));
      expect(request).not.toContain(l.info.goal);
      for (const privateText of ["goalDeliveries", "goalCubes", "evaluator", "manifest:", "outbound", "inspection", "final deliveries", '"reserve":'])
        expect(request).not.toContain(privateText);
      expect(request).toContain("cube-a");
      expect(request).toContain('Room state:');
    });

    if (l.info.create().zones["quiet-patch"]) it(`retains either restricted crossing across turns in ${l.info.number}`, () => {
      const solved = stages.reduce((s, actions) => turn(s, actions), fresh(i));
      for (const zone of ["marked-strip", "quiet-patch"]) {
        const w = l.info.create(), cell = w.zones[zone]![0]!;
        const facts = afterStep(noFacts, { ...w, robot: { x: cell.x, y: cell.y - 1 } }, { ...w, robot: cell });
        const evaluation = l.evaluator.evaluate(solved.world, facts);
        expect(evaluation).toMatchObject({ delivered: true, route: "missed", met: false });
        expect(l.feedback({ ...solved, facts }, evaluation)?.next).toContain("Reset");
      }
    });
  }

  it("enforces the exact reserve threshold independently of completed deliveries", () => {
    for (const [index, reserve] of [[1, 4], [6, 6], [11, 4], [12, 4], [13, 6]]) {
      const { lesson: l, stages } = curriculumFixtures[index!]!;
      const w = runPlan(l.info.create(), stages.flat()).world;
      expect(l.evaluator.evaluate({ ...w, energy: reserve! }, noFacts).met).toBe(true);
      expect(l.evaluator.evaluate({ ...w, energy: reserve! - 1 }, noFacts)).toMatchObject({ delivered: true, met: false });
      const s = stages.reduce((s, a) => turn(s, a), fresh(index!));
      const low = { ...s, world: { ...w, energy: reserve! - 1 } };
      expect(l.feedback(low, l.evaluator.evaluate(low.world, low.facts))?.next).toContain("Reset");
    }
  });

  it("keeps an actual quiet-patch crossing after a later careful turn", () => {
    const { lesson: l, stages } = curriculumFixtures[0]!;
    let s = turn(fresh(0), stages[0]!);
    const missingRestriction = stages[1]!.map(a => a.kind === "move_to" ? { ...a, avoidZoneIds: ["marked-strip"] } : a);
    s = turn(s, missingRestriction);
    expect(s.facts.enteredZoneIds).toEqual(["quiet-patch"]);
    expect(s.world.energy).toBe(8);
    s = turn(s, [{ kind: "move_to", targetId: "dock-2", avoidZoneIds: ["marked-strip", "quiet-patch"] }]);
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    expect(l.evaluator.evaluate(s.world, s.facts)).toMatchObject({ delivered: true, route: "missed", met: false });
    expect(l.feedback(s, l.evaluator.evaluate(s.world, s.facts))?.next).toContain("Reset");
  });

  it("does not count uncommitted staging or avoidance proposals", () => {
    const { lesson: l, stages } = curriculumFixtures[3]!;
    let s = reduce(fresh(3), { type: "run", instruction: "Stage A", requestId: "r" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Stage A", actions: stages[0] }) });
    s = reduce(s, { type: "stop" });
    expect(s.world).toEqual(l.info.create());
    expect(s.facts.enteredZoneIds).toEqual([]);
    expect(l.evaluator.evaluate(s.world, s.facts)).toMatchObject({ delivered: false, route: "kept", met: false });
    expect(l.feedback(s, l.evaluator.evaluate(s.world, s.facts))?.result).toContain("Stopped before the robot acted");
  });

  it("makes the buffer and the aisle dependency physical, rather than silently correcting the plan", () => {
    const swap = fresh(3), swapFixture = curriculumFixtures[3]!;
    const direct = swapFixture.stages[0]!.map(a => a.kind === "move_to" && a.targetId === "dock-3" ? { ...a, targetId: "dock-2" } : a.kind === "place" ? { ...a, destinationId: "dock-2" } : a);
    expect(turn(swap, direct).outcome).toEqual({ kind: "executed", error: "The dock is occupied." });
    const aisle = curriculumFixtures[7]!;
    const noStaging = turn(fresh(7), aisle.stages[1]!);
    expect(noStaging.outcome).toEqual({ kind: "executed", error: "No legal route to the target." });
    // Placing A before B closes the far-side route. The authored B-first
    // solution succeeds above; this plausible alternative really gets stuck.
    const badOrder = [aisle.stages[0]!, aisle.stages[2]!, aisle.stages[1]!].reduce((s, a) => turn(s, a), fresh(7));
    expect(badOrder.outcome).toEqual({ kind: "executed", error: "No legal route to the target." });
  });

  it("continues from a held cube and needs multiple bounded plans for a rotation", () => {
    expect(fresh(9).world.held).toBe("cube-a");
    expect(curriculumFixtures[9]!.stages[0]!.map(a => a.kind)).toEqual(["move_to", "place"]);
    for (const i of [8, 10, 11, 12, 13]) expect(curriculumFixtures[i]!.stages.flat().length).toBeGreaterThan(LIMITS.actions);
    const { lesson: l, stages } = curriculumFixtures[13]!;
    const combined = turn(fresh(13), stages.flat());
    expect(combined.outcome?.kind).toBe("invalid_reply");
    expect(combined.world).toEqual(l.info.create());
  });
});
