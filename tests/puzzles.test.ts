import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { comparable, comparisonLesson } from "../src/application/comparison.ts";
import { noFacts } from "../src/application/facts.ts";
import { turnScore } from "../src/application/score.ts";
import { applyAction, runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { DECODING } from "../src/inference/contract.ts";
import { LESSONS } from "../src/lessons/registry.ts";
import { hintAllowance, PUZZLE_LESSONS, puzzleReserve } from "../src/lessons/puzzles.ts";
import { PUZZLE_ROWS } from "../src/lessons/puzzle-catalog.ts";
import { PUZZLE_TUNING } from "../src/lessons/puzzle-tuning.ts";
import { layoutKey, poseAt, restPose, stepBetween } from "../src/rendering/motion.ts";
import { evidenceTurn, parseSessions, replayFrames } from "../src/storage/records.ts";
import { puzzleFixtures } from "../scripts/puzzle-fixtures.ts";

const model = { id: "m", name: "M", sha256: "test", backend: "cpu", runtimeBuild: "test", multiplier: 1 };
const settings = { temperature: 1, topP: 0.95, topK: 64, minP: 0.05, contextTokens: 4096, maxOutputTokens: 768, thinking: false, decoding: DECODING };
function turn(s: Attempt, actions: readonly Action[]): Attempt {
  s = reduce(s, { type: "run", instruction: "Authored puzzle verification.", requestId: `t${s.turns}` });
  s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Authored stage", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
}

describe("seventy puzzle levels", () => {
  it("has 100 consecutive unique levels, seventy mechanically varied puzzles and seven chapters", () => {
    expect(LESSONS.map(l => l.info.number)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(new Set(LESSONS.map(l => l.info.id)).size).toBe(100);
    expect(new Set(LESSONS.map(l => l.evaluator.id)).size).toBe(100);
    expect(PUZZLE_LESSONS).toHaveLength(70);
    expect(PUZZLE_TUNING).toHaveLength(70);
    expect(new Set(PUZZLE_LESSONS.map(l => l.info.puzzle!.chapter)).size).toBe(7);
    expect(new Set(PUZZLE_ROWS.map(r => r.pattern)).size).toBe(10);
    expect(new Set(PUZZLE_LESSONS.map(l => JSON.stringify({ ...l.info.create(), energy: 0 }))).size).toBe(70);
    const equipment = PUZZLE_LESSONS.map(l => { const w = l.info.create(); return JSON.stringify([w.size, w.walls, w.docks, w.gates, w.lanes, w.zones]); });
    expect(new Set(equipment).size).toBeGreaterThanOrEqual(65);
    expect(new Set(PUZZLE_LESSONS.map(l => l.info.create().size))).toEqual(new Set([6, 7, 8]));
  });
  it("fades optional clues monotonically to zero without obscuring goals or adding automatic walkthroughs", () => {
    const counts = PUZZLE_LESSONS.map(l => l.info.puzzle!.hints.length);
    expect(counts[0]).toBe(3); expect(counts.at(-1)).toBe(0);
    expect(counts.every((n, i) => i === 0 || n <= counts[i - 1]!)).toBe(true);
    expect(PUZZLE_LESSONS.filter(l => l.info.number >= 76).every(l => l.info.puzzle!.hints.length === 0)).toBe(true);
    for (const l of PUZZLE_LESSONS) {
      expect(l.info.puzzle!.hints.length).toBe(hintAllowance(l.info.number));
      expect(l.info.goal).toContain("All other docks empty");
      expect(l.info.goalDeliveries!.length).toBeGreaterThanOrEqual(3);
    }
  });
  for (const [i, { lesson, row, stages }] of puzzleFixtures.entries()) {
    it(`solves ${lesson.info.number}: ${lesson.info.title}; validates each turn, replay and physical animation`, () => {
      let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "test");
      const original = structuredClone(s.world);
      expect(lesson.evaluator.evaluate(s.world, s.facts).met).toBe(false);
      let arrowsEntered = 0, transfers = 0;
      for (const stage of stages) {
        const before = s.world;
        s = turn(s, stage);
        expect(s.outcome).toEqual({ kind: "executed", error: null });
        let prev = before;
        for (const frame of s.plan!.frames) {
          const step = stepBetween(prev, frame.world);
          expect(step, frame.description).not.toBeNull();
          expect(layoutKey(frame.world)).toBe(layoutKey(original));
          expect(poseAt(prev, step!, 0)).toEqual(restPose(prev, step!.facing));
          expect(poseAt(prev, step!, 1)).toEqual(restPose(frame.world, step!.facing));
          if (step!.kind === "transfer") transfers++;
          if (step!.kind === "move" && frame.world.lanes?.some(l => l.cell.x === frame.world.robot.x && l.cell.y === frame.world.robot.y)) arrowsEntered++;
          prev = frame.world;
        }
        const evaluation = lesson.evaluator.evaluate(s.world, s.facts);
        const record = evidenceTurn({ ...s, outcome: s.outcome! }, lesson, { id: `t${s.turns}`, sessionId: "s", at: "2026-10-30T00:00:00Z", model, settings, timings: [], score: evaluation.met ? turnScore(s.turns, 1) : null });
        const loaded = parseSessions(JSON.stringify({ version: 2, turns: [record] }));
        expect(loaded.notice).toBeNull(); expect(loaded.value.turns).toEqual([record]);
        expect(replayFrames(record)).toEqual(s.plan!.frames);
        if (!comparable(record)) throw Error("Current-prompt turn must compare");
        expect(comparisonLesson(record).evaluator.evaluate(s.world, s.facts)).toEqual(evaluation);
        expect(parseSessions(JSON.stringify({ version: 2, turns: [{ ...record, met: !record.met }] })).value.turns).toEqual([]);
      }
      expect(lesson.evaluator.evaluate(s.world, s.facts).met).toBe(true);
      if (row.traffic) expect(arrowsEntered).toBeGreaterThan(0);
      if (["transfer", "remote", "exchange", "relay"].includes(row.pattern) || row.ports) expect(transfers).toBeGreaterThan(0);
      expect(lesson.feedback(s, lesson.evaluator.evaluate(s.world, s.facts))?.next).toBeNull();
      expect(reduce(s, { type: "reset" }).world).toEqual(original);
      expect(reduce(s, { type: "reset" }).facts).toEqual(noFacts);
      expect(original).toEqual(lesson.info.create());
      expect(PUZZLE_TUNING[i]!.energy).toBe(original.energy);
    });
    it(`keeps ${lesson.info.number}'s clues, solution and grading requirements outside inference`, () => {
      let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "test");
      s = reduce(s, { type: "run", instruction: "I will give my own plan.", requestId: "r" });
      const request = JSON.stringify(pendingRequest(s));
      expect(request).not.toContain(lesson.info.goal);
      expect(request).not.toContain(row.id);
      for (const h of lesson.info.puzzle!.hints) expect(request).not.toContain(h);
      for (const hidden of ["puzzleWitness", "goalDeliveries", "puzzleReserve", "optional clues", '"hints":', '"reserve":']) expect(request).not.toContain(hidden);
    });
    it(`does not award ${lesson.info.number} for partial, swapped or resource-incomplete results`, () => {
      const initial = lesson.info.create();
      const partial = turn(createAttempt(initial, lesson.info.zoneDescriptions, "test"), stages[0]!);
      expect(lesson.evaluator.evaluate(partial.world, partial.facts).met).toBe(false);
      const complete = stages.slice(1).reduce((s, a) => turn(s, a), partial);
      const first = complete.world.cubes[0]!, second = complete.world.cubes[1]!;
      const swapped = { ...complete.world, cubes: complete.world.cubes.map(c => c.id === first.id ? { ...c, cell: second.cell } : c.id === second.id ? { ...c, cell: first.cell } : c) };
      expect(lesson.evaluator.evaluate(swapped, complete.facts).met).toBe(false);
      for (const dock of complete.world.docks.filter(d => d.charge)) {
        const unused = { ...complete.world, docks: complete.world.docks.map(d => d.id === dock.id ? { ...d, charge: { ...d.charge!, uses: 1 } } : d) };
        expect(lesson.evaluator.evaluate(unused, complete.facts)).toMatchObject({ delivered: true, met: false });
      }
      for (const gate of complete.world.gates?.filter(g => g.latch) ?? []) {
        const unlatched = { ...complete.world, gates: complete.world.gates!.map(g => g.id === gate.id ? { ...g, latched: false } : g) };
        expect(lesson.evaluator.evaluate(unlatched, complete.facts).met).toBe(false);
      }
      const reserve = puzzleReserve(lesson.info.number);
      if (reserve) expect(lesson.evaluator.evaluate({ ...complete.world, energy: reserve - 1 }, complete.facts).met).toBe(false);
      for (const zone of Object.keys(initial.zones)) expect(lesson.evaluator.evaluate(complete.world, { ...complete.facts, enteredZoneIds: [zone] })).toMatchObject({ delivered: true, route: "missed", met: false });
      const factual = lesson.feedback(partial, lesson.evaluator.evaluate(partial.world, partial.facts));
      for (const h of lesson.info.puzzle!.hints) expect(JSON.stringify(factual)).not.toContain(h);
    });
  }
  it("has increasing dependency depth and progressively less energy slack against its witnesses", () => {
    expect(puzzleFixtures.slice(0, 10).every(f => f.stages.length <= 5)).toBe(true);
    expect(puzzleFixtures.slice(-10).every(f => f.stages.length >= 8)).toBe(true);
    const final = puzzleFixtures.at(-1)!;
    expect(runPlan({ ...final.lesson.info.create(), energy: final.lesson.info.create().energy - 1 }, final.stages.flat()).error !== null ||
      !final.lesson.evaluator.evaluate(runPlan({ ...final.lesson.info.create(), energy: final.lesson.info.create().energy - 1 }, final.stages.flat()).world, noFacts).met).toBe(true);
  });
  it("keeps latching and transfer effects uncommitted until the placement microstep", () => {
    for (const n of [41, 52]) {
      const fixture = puzzleFixtures[n - 31]!, l = fixture.lesson;
      let s = createAttempt(l.info.create(), l.info.zoneDescriptions, "test");
      s = reduce(s, { type: "run", instruction: "Test stage", requestId: "r" });
      s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Test stage", actions: fixture.stages[0] }) });
      while (s.cursor < s.plan!.frames.length - 1) s = reduce(s, { type: "advance" });
      expect(s.world.held).not.toBeNull();
      const stopped = reduce(s, { type: "stop" });
      expect(stopped.world).toBe(s.world);
      const committed = reduce(s, { type: "advance" });
      expect(committed.world.held).toBeNull();
      expect(lessonSnapshot(committed)).not.toEqual(lessonSnapshot(stopped));
      expect(reduce(committed, { type: "reset" }).world).toEqual(l.info.create());
    }
  });
});
const lessonSnapshot = (s: Attempt) => ({ cubes: s.world.cubes, gates: s.world.gates });

describe("new physical puzzle mechanics", () => {
  it("rejects wrong socket keys without spending energy or moving the held cube", () => {
    const f = puzzleFixtures[0]!, w = f.lesson.info.create();
    const picked = runPlan(w, f.stages[0]!.slice(0, -1)).world;
    const locked = { ...picked, docks: picked.docks.map(d => d.id === "dock-7" ? { ...d, accepts: ["cube-b"] } : d) };
    const r = applyAction(locked, { kind: "place", destinationId: "dock-7" });
    expect(r.error).toContain("does not accept"); expect(r.world).toBe(locked); expect(r.frames).toEqual([]);
  });
});
