import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { comparable, comparisonLesson } from "../src/application/comparison.ts";
import { noFacts } from "../src/application/facts.ts";
import { turnScore } from "../src/application/score.ts";
import { gateOpen, runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { DECODING, LIMITS } from "../src/inference/contract.ts";
import { LESSONS } from "../src/lessons/registry.ts";
import { layoutKey, stepBetween } from "../src/rendering/motion.ts";
import { evidenceTurn, parseSessions, replayFrames } from "../src/storage/records.ts";
import { mechanicsFixtures } from "../scripts/mechanics-fixtures.ts";
import { equipmentNotes } from "../src/ui/equipment.ts";

function turn(s: Attempt, actions: readonly Action[]): Attempt {
  s = reduce(s, { type: "run", instruction: "Authored equipment test, not model output.", requestId: `t${s.turns}` });
  s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Test equipment", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
}
describe("levels 21–30", () => {
  it("registers ten distinct equipment lessons after the original twenty", () => {
    expect(LESSONS.slice(0, 30).map(l => l.info.number)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(new Set(LESSONS.map(l => l.info.id)).size).toBe(LESSONS.length);
    expect(new Set(LESSONS.map(l => l.evaluator.id)).size).toBe(LESSONS.length);
    expect(mechanicsFixtures.map(f => f.lesson.info.id)).toEqual(["power-the-gate", "keep-power", "plate-handoff", "charging-stop", "heavy-freight", "two-charging-stops", "two-gate-relay", "heavy-relay", "relay-reassignment", "master-the-workshop"]);
  });
  for (const { lesson, stages } of mechanicsFixtures) {
    const fresh = () => createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "test");
    it(`solves ${lesson.info.number}, saves/replays each stage, and animates equipment without rebuilding`, () => {
      let s = fresh(); const initial = structuredClone(s.world);
      expect(lesson.evaluator.evaluate(s.world, s.facts).met).toBe(false);
      for (const stage of stages) {
        expect(stage.length).toBeLessThanOrEqual(LIMITS.actions);
        const before = s.world;
        s = turn(s, stage);
        expect(s.outcome).toEqual({ kind: "executed", error: null });
        let previous = before;
        for (const frame of s.plan!.frames) {
          expect(layoutKey(frame.world)).toBe(layoutKey(initial));
          expect(stepBetween(previous, frame.world)).not.toBeNull(); previous = frame.world;
        }
        const evaluation = lesson.evaluator.evaluate(s.world, s.facts);
        const record = evidenceTurn({ ...s, outcome: s.outcome! }, lesson, { id: `t${s.turns}`, sessionId: "s", at: "2026-10-30T00:00:00Z", timings: [],
          model: { id: "m", name: "M", sha256: "test", backend: "cpu", runtimeBuild: "test", multiplier: 1 }, score: evaluation.met ? turnScore(s.turns, 1) : null,
          settings: { temperature: 1, topP: 0.95, topK: 64, minP: 0.05, contextTokens: 4096, maxOutputTokens: 768, thinking: false, decoding: DECODING } });
        const loaded = parseSessions(JSON.stringify({ version: 2, turns: [record] }));
        expect(loaded.notice).toBeNull(); expect(loaded.value.turns).toEqual([record]); expect(replayFrames(record)).toEqual(s.plan!.frames);
        if (!comparable(record)) throw Error("Expected comparable turn");
        expect(comparisonLesson(record).evaluator.evaluate(s.world, s.facts)).toEqual(evaluation);
        expect(parseSessions(JSON.stringify({ version: 2, turns: [{ ...record, met: !record.met }] })).value.turns).toEqual([]);
      }
      expect(lesson.evaluator.evaluate(s.world, s.facts).met).toBe(true);
      expect(lesson.feedback(s, lesson.evaluator.evaluate(s.world, s.facts))?.next).toBeNull();
      expect(initial).toEqual(lesson.info.create());
      const reset = reduce(s, { type: "reset" }); expect(reset.world).toEqual(initial); expect(reset.facts).toEqual(noFacts);
      expect(equipmentNotes(s.world).filter(n => n.includes("closed"))).toEqual([]);
    });
    it(`keeps ${lesson.info.number}'s private assignments and reserve out of the request`, () => {
      const s = reduce(fresh(), { type: "run", instruction: lesson.info.suggestion, requestId: "r" });
      const request = JSON.stringify(pendingRequest(s));
      expect(request).not.toContain(lesson.info.goal);
      for (const word of ["goalDeliveries", "evaluator", "requiredCharges", '"reserve":', "Final manifest:"]) expect(request).not.toContain(word);
      expect(request).toContain("plateId");
    });
    it(`rejects incomplete ${lesson.info.number} and respects final reserves, charge use and route history`, () => {
      let s = turn(fresh(), stages[0]!);
      expect(lesson.evaluator.evaluate(s.world, s.facts).met).toBe(false);
      s = stages.slice(1).reduce((state, stage) => turn(state, stage), s);
      const wrong = { ...s.world, cubes: s.world.cubes.map(c => c.id === "cube-a" ? { ...c, cell: null } : c), held: "cube-a" };
      expect(lesson.evaluator.evaluate(wrong, s.facts).met).toBe(false);
      for (const d of s.world.docks.filter(d => d.charge)) {
        const unused = { ...s.world, docks: s.world.docks.map(x => x.id === d.id ? { ...x, charge: { ...d.charge!, uses: 1 } } : x) };
        expect(lesson.evaluator.evaluate(unused, s.facts)).toMatchObject({ delivered: true, met: false });
      }
      const reserve = lesson.info.number === 25 ? 2 : [28, 29].includes(lesson.info.number) ? 4 : lesson.info.number === 30 ? 6 : 0;
      expect(lesson.evaluator.evaluate({ ...s.world, energy: reserve }, s.facts).met).toBe(true);
      if (reserve) expect(lesson.evaluator.evaluate({ ...s.world, energy: reserve - 1 }, s.facts).met).toBe(false);
      for (const zone of Object.keys(s.world.zones)) expect(lesson.evaluator.evaluate(s.world, { ...s.facts, enteredZoneIds: [zone] })).toMatchObject({ delivered: true, route: "missed", met: false });
      expect(s.world.gates!.every(g => gateOpen(s.world, g))).toBe(true);
      if (lesson.info.number >= 29) {
        const buffer = s.world.docks.find(d => d.id === "dock-6")!;
        const occupiedBuffer = { ...s.world, cubes: [...s.world.cubes, { id: "extra-cube", label: "Extra", cell: buffer.cell }] };
        expect(lesson.evaluator.evaluate(occupiedBuffer, s.facts)).toMatchObject({ delivered: true, met: false });
      }
      expect(runPlan(lesson.info.create(), stages.flat()).world).toEqual(s.world);
    });
  }
});
