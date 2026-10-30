import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { comparable, comparisonLesson, pairMismatch, runMismatch, startComparison } from "../src/application/comparison.ts";
import type { ComparableTurn } from "../src/application/comparison.ts";
import { firstRoom, scriptedDelivery } from "../src/lessons/first-room.ts";
import { markedStrip } from "../src/lessons/marked-strip.ts";
import { taskCard } from "../src/lessons/task-card.ts";
import { combinedChallenge, contextRule, coordinatedDelivery } from "../src/lessons/advanced.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { DECODING } from "../src/inference/contract.ts";
import type { CatalogModel } from "../src/inference/host.ts";
import type { GenerationSettings } from "../src/inference/settings.ts";
import { validSettings } from "../src/inference/settings.ts";
import { addComparison, emptyComparisons, KEEP_PAIRS, parseComparisons } from "../src/storage/comparisons.ts";
import { evidenceTurn, parseSessions } from "../src/storage/records.ts";
import { parsePreferences, writeQueue } from "../src/storage/preferences.ts";

const settings: GenerationSettings = { temperature: 1, topP: 0.95, topK: 64, minP: 0.05, contextTokens: 4096, maxOutputTokens: 768, thinking: false, decoding: DECODING };
const model = { id: "m", name: "M", sha256: "abc", backend: "cpu", runtimeBuild: "b11669", multiplier: 1 };
const runtime = { modelId: "m", sessionId: "runtime", backend: "cpu", loadMs: 20, fallbackReason: null };
const catalog = { ...model, settings } as unknown as CatalogModel;
const finish = (s: Attempt, actions = scriptedDelivery("cube-a")): Attempt => {
  s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "Delivery", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
};
const save = (s: Attempt, lesson: Lesson, suppliedExchanges = 0): ComparableTurn => {
  if (!s.outcome) throw Error("No outcome");
  const t = evidenceTurn({ ...s, outcome: s.outcome }, lesson, { id: "t", sessionId: "s", at: "2026-10-26T12:00:00Z", model, score: null, timings: [], settings, suppliedExchanges });
  if (!comparable(t)) throw Error("Not comparable");
  return t;
};
const source = (lesson = firstRoom) => save(finish(reduce(createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "old-runtime"), { type: "run", instruction: "Deliver cube A", requestId: "a" })), lesson);

describe("comparison isolation and matching", () => {
  it("reconstructs each new lesson's private evaluator and goal for comparison", () => {
    for (const lesson of [contextRule, coordinatedDelivery, combinedChallenge]) {
      const t = source(lesson), restored = comparisonLesson(t);
      expect(restored.info.goal).toBe(lesson.info.goal);
      expect(restored.info.goalDeliveries).toEqual(lesson.info.goalDeliveries);
      expect(restored.evaluator.id).toBe(lesson.evaluator.id);
      const s = startComparison(t, "Try both assignments", "new-model", "b");
      expect(s.world).toEqual(t.startWorld);
      expect(restored.evaluator.evaluate(s.world, s.facts).met).toBe(false);
      expect(parseSessions(JSON.stringify({ version: 2, turns: [t] })).notice).toBeNull();
    }
  });
  it("starts from the saved turn, retaining previous session violations and turn count without touching the source", () => {
    const a = { ...source(markedStrip), turn: 4, factsBefore: { enteredZoneIds: ["marked-strip"], avoidRequestedZoneIds: [], asked: true } };
    const before = structuredClone(a);
    const s = startComparison(a, "New words", "new-model", "b");
    expect(s.turns).toBe(4); expect(s.world).toEqual(a.startWorld); expect(s.facts).toEqual(a.factsBefore);
    expect(s.pending).toMatchObject({ modelSessionId: "new-model", requestId: "b" });
    expect(a).toEqual(before);
    const oldTicket = { requestId: "a", attemptId: 1, modelSessionId: "old-runtime", revision: 1 };
    expect(reduce(s, { type: "reply", ticket: oldTicket, raw: "{}" })).toBe(s);
  });
  it("preserves supplied clarification context without claiming B asked the supplied question", () => {
    let s = reduce(createAttempt(firstRoom.info.create(), {}, "old"), { type: "run", instruction: "Deliver it", requestId: "a" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "clarify", question: "Which cube?", optionIds: ["cube-a", "cube-b"] }) });
    s = reduce(s, { type: "answer", text: "Red cube A", requestId: "answer" });
    const a = save(finish(s), firstRoom);
    const bState = startComparison(a, a.instruction, "new", "b");
    expect(pendingRequest(bState)?.request.messages).toEqual(pendingRequest({ ...s, modelSessionId: "new" })?.request.messages);
    const b = save(finish(bState), firstRoom, a.transcript.length);
    expect(b.result.asked).toBe(false);
    expect(parseSessions(JSON.stringify({ version: 2, turns: [a, b] })).value.turns).toHaveLength(2);
    expect(pairMismatch(a, b, "prompt")).toBeNull();
  });
  it("keeps the private task card outside the reconstructed request", () => {
    const a = source(taskCard), alternate = { ...a, card: { dockId: "dock-1", label: "Dock 1" } };
    const request = (t: ComparableTurn) => pendingRequest(startComparison(t, "Take A to my dock", "new", "b"))?.request;
    expect(request(a)).toEqual(request(alternate));
    expect(comparisonLesson(alternate).evaluator.card).toEqual(alternate.card);
  });
  it("rejects prompt reruns with changed backend, artifact, settings or runtime before generating", () => {
    const a = source();
    expect(runMismatch(a, "prompt", catalog, runtime, "b11669")).toBeNull();
    for (const changed of [{ ...catalog, sha256: "other" }, { ...catalog, settings: { ...settings, temperature: 0.7 } }])
      expect(runMismatch(a, "prompt", changed, runtime, "b11669")).toContain("original");
    expect(runMismatch(a, "prompt", catalog, { ...runtime, backend: "vulkan" }, "b11669")).toContain("original");
    expect(runMismatch(a, "prompt", catalog, runtime, "new-runtime")).toContain("original");
    expect(runMismatch(a, "model", catalog, runtime, "b11669")).toContain("different");
  });
  it("keeps compact/1 turns and pairs readable but never reruns them under the newer grammar", () => {
    const a = source(), old = { ...a, settings: { ...a.settings, decoding: "compact/1" } };
    expect(parseSessions(JSON.stringify({ version: 2, turns: [old] })).value.turns).toHaveLength(1);
    expect(comparable(old)).toBe(false);
    expect(pairMismatch(old, { ...old, instruction: "Changed wording" }, "prompt")).toBeNull();
    expect(pairMismatch(a, { ...old, model: { ...a.model, id: "second" } }, "model")).not.toBeNull();
    const pair = { id: "p", at: a.at, mode: "prompt" as const, a: old, b: { ...old, instruction: "Changed wording" } };
    expect(parseComparisons(JSON.stringify({ version: 1, pairs: [pair] })).value.pairs).toHaveLength(1);
  });
  it("rejects mismatched room, cumulative facts, wording, transcript and model identity in saved pairs", () => {
    const a = source(), b = { ...a, model: { ...a.model, id: "second" } };
    expect(pairMismatch(a, b, "model")).toBeNull();
    for (const changed of [{ ...b, instruction: "other" }, { ...b, startWorld: { ...b.startWorld, energy: 2 } },
      { ...b, factsBefore: { ...b.factsBefore, asked: true } }, { ...b, transcript: [{ question: "Q", answer: "A", optionIds: [] }], suppliedExchanges: 1 }])
      expect(pairMismatch(a, changed, "model")).not.toBeNull();
    expect(pairMismatch(a, b, "prompt")).toContain("configuration");
  });
  it("explicit model switches reset even when the transport is already absent; same-model recovery preserves progress", () => {
    const s = { ...createAttempt(firstRoom.info.create(), {}, null), turns: 3, facts: { enteredZoneIds: [], avoidRequestedZoneIds: [], asked: true } };
    expect(reduce(s, { type: "runtime", modelSessionId: "recovered" }).turns).toBe(3);
    expect(reduce(s, { type: "model", modelSessionId: null, force: true })).toMatchObject({ turns: 0, facts: { asked: false } });
  });
});

describe("comparison persistence and preferences", () => {
  it("keeps pairs independently of history and validates both complete records on load", () => {
    const a = source(), b = { ...a, instruction: "Changed wording" };
    const pair = { id: "p", at: a.at, mode: "prompt" as const, a, b };
    const saved = addComparison(emptyComparisons, pair);
    expect(addComparison(saved, pair)).toBe(saved);
    expect(parseComparisons(JSON.stringify(saved))).toEqual({ value: saved, notice: null });
    expect(parseComparisons(JSON.stringify({ ...saved, pairs: [{ ...pair, b: { ...b, frames: [] } }, pair] })).value.pairs).toHaveLength(1);
    let full = emptyComparisons;
    for (let i = 0; i < KEEP_PAIRS; i++) full = addComparison(full, { ...pair, id: String(i) });
    expect(() => addComparison(full, { ...pair, id: "overflow" })).toThrow("Five");
    expect(full.pairs[0]?.a).toEqual(a);
    const old = { ...pair, a: { ...a, promptVersion: "older" }, b: { ...b, promptVersion: "older" } };
    expect(parseComparisons(JSON.stringify({ version: 1, pairs: [old] })).value.pairs).toHaveLength(1);
  });
  it("does not claim legacy sampling; validates new settings and supplied context counts", () => {
    const a = source();
    expect(comparable({ ...a, version: 2, settings: undefined } as unknown as ComparableTurn)).toBe(false);
    for (const bad of [{ ...settings, thinking: true }, { ...settings, contextTokens: 1 }, { ...settings, topP: 8 }, { ...settings, temperature: NaN }]) expect(validSettings(bad)).toBe(false);
    for (const decoding of ["compact/1", "compact/2", DECODING]) expect(validSettings({ ...settings, decoding })).toBe(true);
    expect(validSettings({ ...settings, decoding: "compact/9" })).toBe(false);
    const bad = { ...a, suppliedExchanges: 1 };
    expect(parseSessions(JSON.stringify({ version: 2, turns: [bad] })).value.turns).toEqual([]);
  });
  it("keeps compact/2 recordings replayable without claiming a current exact comparison", () => {
    const a = source(), old = { ...a, promptVersion: "p1-dev-2", settings: { ...settings, decoding: "compact/2" } };
    const loaded = parseSessions(JSON.stringify({ version: 2, turns: [old] }));
    expect(loaded.notice).toBeNull();
    expect(loaded.value.turns).toEqual([old]);
    expect(comparable(old)).toBe(false);
    expect(parseComparisons(JSON.stringify({ version: 1, pairs: [{ id: "old", at: old.at, mode: "prompt", a: old, b: old }] })).value.pairs).toHaveLength(1);
  });
  it("validates remembered catalog selection and recovers missing or invalid preferences", () => {
    expect(parsePreferences('{"version":1,"modelId":"m"}', ["m"]).value.modelId).toBe("m");
    expect(parsePreferences(null, ["m"]).notice).toBeNull();
    for (const json of ["{", '{"version":2,"modelId":"m"}', '{"version":1,"modelId":"unknown"}']) expect(parsePreferences(json, ["m"]).notice).not.toBeNull();
  });
  it("serializes slow and failing writes so a later snapshot cannot be overwritten", async () => {
    let release!: () => void;
    const calls: string[] = [];
    const write = writeQueue(async (_name: string, json) => { calls.push(json); if (json === "1") await new Promise<void>(r => { release = r; }); if (json === "2") throw Error("disk"); });
    const one = write("sessions", 1), two = write("sessions", 2), three = write("sessions", 3);
    const rejected = expect(two).rejects.toThrow("disk");
    await Promise.resolve(); await Promise.resolve();
    expect(calls).toEqual(["1"]); release();
    await one; await rejected; await three;
    expect(calls).toEqual(["1", "2", "3"]);
  });
});
