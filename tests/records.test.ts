import { describe, expect, it } from "vitest";
import { mechanicsFixtures } from "../scripts/mechanics-fixtures.ts";
import { puzzleFixtures } from "../scripts/puzzle-fixtures.ts";
import { createAttempt, reduce } from "../src/application/attempt.ts";
import { runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { createFirstRoom, scriptedDelivery } from "../src/lessons/first-room.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { markedStrip, STRIP_LESSON } from "../src/lessons/marked-strip.ts";
import { taskCard } from "../src/lessons/task-card.ts";
import { authoredDelivery, combinedChallenge, contextRule, coordinatedDelivery, pairedDelivery } from "../src/lessons/advanced.ts";
import { PROTOCOL_VERSION } from "../src/inference/contract.ts";
import { PROMPT_VERSION } from "../src/inference/request.ts";
import { addTurn, emptyProgress, emptySessions, evidenceTurn, KEEP_TURNS, parseProgress, parseSessions, PROGRESS_VERSION, recordBest, replayAdvance,
  playReplay, replayFinished, replayFrames, replayWorld, sameRequestContract, supportedTurn } from "../src/storage/records.ts";
import type { EvidenceTurn, LegacyTurn, Replay } from "../src/storage/records.ts";

const room = createFirstRoom();
const actions = scriptedDelivery("cube-a");
const frames = runPlan(room, actions).frames;
const record = (over: Partial<LegacyTurn> = {}): LegacyTurn => ({
  version: 1, id: "t1", sessionId: "s1", lessonId: "first-room", lessonVersion: 1, turn: 1, at: "2026-10-24T00:00:00.000Z",
  model: { id: "m", name: "M", sha256: "x", backend: "cpu", runtimeBuild: "b11669", multiplier: 1 },
  protocol: "tiny-robot-reply/1", promptVersion: "p1-dev-2", instruction: "Put Red cube A on Dock 1.", transcript: [],
  reply: { kind: "plan", interpretation: "Deliver A.", actions }, outcome: { kind: "executed", error: null },
  startWorld: room, frames, met: true, score: 1000, timings: [], ...over,
});

describe("saved records", () => {
  it("keeps the latest turns only", () => {
    let s = emptySessions;
    for (let i = 0; i < KEEP_TURNS + 5; i++) s = addTurn(s, record({ id: `t${i}` }));
    expect(s.turns).toHaveLength(KEEP_TURNS);
    expect(s.turns[0]?.id).toBe(`t${KEEP_TURNS + 4}`);
  });
  it("keeps the best score per key", () => {
    const p1 = recordBest(emptyProgress, "first-room/m", 600, 3, "a");
    expect(recordBest(p1, "first-room/m", 400, 4, "b")).toBe(p1);
    expect(recordBest(p1, "first-room/m", 1000, 1, "c").best["first-room/m"]).toEqual({ score: 1000, turns: 1, at: "c" });
  });
  it("round-trips through JSON and refuses unknown versions", () => {
    const s = addTurn(emptySessions, record());
    expect(parseSessions(JSON.stringify(s)).value).toEqual(s);
    expect(parseSessions(JSON.stringify({ version: 3, turns: [] })).notice).toContain("unsupported version");
    expect(parseProgress(null)).toEqual({ value: emptyProgress, notice: null });
  });
  it("rejects unnormalized network action tuples in persisted records before replay", () => {
    const raw = { ...record(), reply: { kind: "plan", interpretation: "Deliver.", actions: [["move_to", "cube-a", []], ["pick_up", "cube-a"]] } };
    const loaded = parseSessions(JSON.stringify({ version: 2, turns: [raw] }));
    expect(loaded.value.turns).toEqual([]);
    expect(loaded.notice).not.toBeNull();
  });
  it("replays a saved trace only when the current rules reproduce it", () => {
    expect(replayFrames(record())).toEqual(frames);
    expect(replayFrames(record({ frames: frames.slice(0, 3) }))).toEqual(frames.slice(0, 3));
    const tampered = frames.map((f, i) => i === 2 ? { ...f, world: { ...f.world, energy: 99 } } : f);
    expect(replayFrames(record({ frames: tampered }))).toBeNull();
    expect(replayFrames(record({ reply: null, frames: [] }))).toBeNull();
  });
  it("advances replay only when its current world is shown", () => {
    const start: Replay = { record: record(), frames, index: 0 };
    expect(replayWorld(start)).toBe(room);
    // A settle from an interrupted animation reports another world and must not skip a step.
    expect(replayAdvance(start, frames[2]!.world)).toBe(start);
    const one = replayAdvance(start, room);
    expect(one.index).toBe(1);
    expect(replayWorld(one)).toBe(frames[0]!.world);
    let r = start;
    while (r.index < frames.length) r = replayAdvance(r, replayWorld(r));
    expect(replayFinished(r, frames[frames.length - 2]!.world)).toBe(false);
    expect(replayFinished(r, replayWorld(r))).toBe(true);
    expect(replayAdvance(r, replayWorld(r))).toBe(r);
  });
  it("rebuilds a saved request only under its own prompt and protocol", () => {
    expect(sameRequestContract(record({ promptVersion: PROMPT_VERSION, protocol: PROTOCOL_VERSION }))).toBe(true);
    expect(sameRequestContract(record({ promptVersion: "p0-old", protocol: PROTOCOL_VERSION }))).toBe(false);
    expect(sameRequestContract(record({ promptVersion: PROMPT_VERSION, protocol: "tiny-robot-reply/0" }))).toBe(false);
  });
  it("starts and resumes settled recordings without waiting for another renderer callback", () => {
    const start: Replay = { record: record(), frames, index: 0 };
    expect(playReplay(start, room).index).toBe(1);
    const paused = { ...start, index: 2 };
    expect(playReplay(paused, replayWorld(paused)).index).toBe(3);
    // During an animation, wait for its existing callback rather than skip it.
    expect(playReplay(paused, room)).toBe(paused);
    const end = { ...start, index: frames.length };
    expect(playReplay(end, replayWorld(end)).index).toBe(0);
  });
  it("rejects malformed records before rendering while retaining valid turns", () => {
    for (const bad of [{ version: 1 }, { ...record(), instruction: null }, { ...record(), frames: null },
      { ...record(), model: {} }, { ...record(), outcome: { kind: "executed" } },
      { ...record(), timings: [{ ms: 1 }] }, { ...record(), transcript: [{ question: "Which?" }] },
      { ...record(), startWorld: { ...room, robot: { x: 99, y: 0 } } },
      { ...record(), startWorld: { ...room, held: "cube-a" } },
      { ...record(), frames: [{ world: {}, description: "bad" }] },
      { ...record(), reply: { kind: "plan", interpretation: "bad", actions: [null] } }]) {
      const loaded = parseSessions(JSON.stringify({ version: 1, turns: [bad, record()] }));
      expect(loaded.value.turns).toEqual([record()]);
      expect(loaded.notice).toContain("invalid");
      expect(replayFrames(loaded.value.turns[0]!)).toEqual(frames);
    }
  });
  it("requires every saved turn field and validates nested snapshots", () => {
    for (const key of Object.keys(record())) {
      const bad: Record<string, unknown> = { ...record() };
      delete bad[key];
      expect(parseSessions(JSON.stringify({ version: 1, turns: [bad] })).value.turns, key).toEqual([]);
    }
    const duplicate = { ...room, cubes: [room.cubes[0]!, room.cubes[0]!] };
    expect(parseSessions(JSON.stringify({ version: 1, turns: [record({ startWorld: duplicate })] })).value.turns).toEqual([]);
  });
  it("recovers from malformed JSON and validates score entries", () => {
    expect(parseSessions("{").notice).not.toBeNull();
    expect(parseProgress("{").notice).not.toBeNull();
    const good = { score: 800, turns: 2, at: "2026-10-25T00:00:00.000Z" };
    const loaded = parseProgress(JSON.stringify({ version: 1, best: { good, bad: { score: "1000" }, null: null } }));
    expect(loaded.value.best).toEqual({ good });
    expect(loaded.notice).toContain("invalid");
    for (const bad of [{ ...good, score: -1 }, { ...good, turns: 0 }, { ...good, at: "invalid" }])
      expect(parseProgress(JSON.stringify({ version: 1, best: { bad } })).value.best).toEqual({});
  });
});

// A version 2 turn produced by the real reducer, simulator and evaluator.
const context = { id: "e1", sessionId: "s2", at: "2026-10-26T00:00:00.000Z", score: 1000, timings: [],
  model: { id: "m", name: "M", sha256: "x", backend: "cpu", runtimeBuild: "b11669", multiplier: 1 } };
const played = (lesson: Lesson, raws: readonly string[], stopAfter?: number) => {
  let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "m1");
  s = reduce(s, { type: "run", instruction: lesson.info.suggestion, requestId: "r0" });
  raws.forEach((raw, i) => {
    s = reduce(s, { type: "reply", ticket: s.pending!, raw });
    if (s.phase === "clarifying" && i < raws.length - 1) s = reduce(s, { type: "answer", text: "Dock 2", requestId: `r${i + 1}` });
  });
  for (let n = 0; s.phase === "executing" && (stopAfter === undefined || n < stopAfter); n++) s = reduce(s, { type: "advance" });
  if (s.phase !== "finished") s = reduce(s, { type: "stop" });
  if (!s.outcome) throw new Error("turn did not finish");
  return evidenceTurn({ ...s, outcome: s.outcome }, lesson, context);
};
const planOf = (...actions: unknown[]) => JSON.stringify({ kind: "plan", interpretation: "Carry A.", actions });
const crossing = planOf({ kind: "pick_up", objectId: "cube-a" }, { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" });
const careful = planOf({ kind: "pick_up", objectId: "cube-a" }, { kind: "move_to", targetId: "dock-1", avoidZoneIds: ["marked-strip"] }, { kind: "place", destinationId: "dock-1" });
const askDock = JSON.stringify({ kind: "clarify", question: "Which dock?", optionIds: ["dock-1", "dock-2"] });
const toDock2 = planOf({ kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-a" },
  { kind: "move_to", targetId: "dock-2", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-2" });
const load = (...turns: unknown[]) => parseSessions(JSON.stringify({ version: 2, turns }));

describe("session evidence records", () => {
  it("fits large-board history within the native four-megabyte record limit", () => {
    const { lesson, stages } = puzzleFixtures.at(-1)!;
    const opened = runPlan(lesson.info.create(), stages.slice(0, 4).flat()).world;
    let s = createAttempt({ ...opened, energy: 500 }, lesson.info.zoneDescriptions, "large-trace-test");
    const actions: Action[] = Array.from({ length: 12 }, (_, i) => ({ kind: "move_to", targetId: i % 2 ? "dock-7" : "dock-1", avoidZoneIds: ["quiet-patch"] }));
    s = reduce(s, { type: "run", instruction: "Synthetic large-board history trace.", requestId: "large" });
    s = reduce(s, { type: "reply", ticket: s.pending!, raw: planOf(...actions) });
    while (s.phase === "executing") s = reduce(s, { type: "advance" });
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    const record = evidenceTurn({ ...s, outcome: s.outcome! }, lesson, { ...context, score: null });
    let history = emptySessions;
    for (let i = 0; i < 20; i++) history = addTurn(history, { ...record, id: `large-${i}`, sessionId: `s-${i}` });
    expect(history.turns[0]!.id).toBe("large-19");
    expect(history.turns.length).toBeLessThan(20);
    expect(new TextEncoder().encode(JSON.stringify(history)).length).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(parseSessions(JSON.stringify(history)).notice).toBeNull();
  });
  it("rejects corrupted puzzle links, keys, latches, arrows and oversized board dimensions", () => {
    const { lesson, stages } = puzzleFixtures.at(-1)!;
    const t = played(lesson, [planOf(...stages[0]!)]), w = t.startWorld;
    expect(load(t).notice).toBeNull();
    const malformed = [
      { ...w, size: 9 }, { ...w, size: 7.5 },
      ...[[], ["absent"], ["cube-a", "cube-a"]].map(accepts => ({ ...w, docks: w.docks.map((d, i) => i === 0 ? { ...d, accepts } : d) })),
      ...["absent", "dock-9"].map(transferTo => ({ ...w, docks: w.docks.map(d => d.id === "dock-9" ? { ...d, transferTo } : d) })),
      { ...w, docks: w.docks.map(d => d.id === "dock-9" ? { ...d, transferTo: "dock-4" } : d.id === "dock-4" ? { ...d, transferTo: "dock-6" } : d) },
      { ...w, docks: w.docks.map(d => d.id === "dock-9" ? { ...d, charge: { amount: 5, uses: 1 } } : d) },
      { ...w, gates: w.gates!.map(g => ({ ...g, requires: [g.plateId] })) },
      { ...w, gates: w.gates!.map(g => ({ ...g, requires: ["absent"] })) },
      { ...w, gates: w.gates!.map(g => ({ ...g, latch: false })) },
      { ...w, gates: w.gates!.map(({ latch: _latch, ...g }) => g) },
      { ...w, lanes: [w.lanes![0], w.lanes![0]] },
      { ...w, lanes: [{ cell: { x: 99, y: 0 }, direction: "east" }] },
      { ...w, lanes: [{ cell: { x: 1, y: 1 }, direction: "diagonal" }] },
      { ...w, lanes: [{ cell: w.walls[0], direction: "east" }] },
    ];
    for (const startWorld of malformed) expect(load({ ...t, startWorld }).value.turns).toEqual([]);
  });
  it("rejects malformed equipment metadata and changed charge histories before replay", () => {
    const { lesson, stages } = mechanicsFixtures[3]!;
    const t = played(lesson, [planOf(...stages[0]!)]);
    expect(load(t).notice).toBeNull();
    const w = t.startWorld;
    const bad = [
      { ...w, gates: [{ ...w.gates![0], plateId: "absent" }] },
      { ...w, gates: [{ ...w.gates![0], open: true }] },
      { ...w, gates: [{ ...w.gates![0], cell: w.walls[0] }] },
      { ...w, gates: [{ ...w.gates![0], id: "cube-a" }] },
      { ...w, cubes: w.cubes.map(c => ({ ...c, moveCost: 0 })) },
      ...[null, { amount: -1, uses: 1 }, { amount: 20, uses: 99 }, { amount: 20, uses: 0.5 }].map(charge => ({ ...w, docks: w.docks.map(d => d.id === "dock-4" ? { ...d, charge } : d) })),
      { ...w, docks: w.docks.map(d => d.charge ? { ...d, charge: { ...d.charge, uses: 0 } } : d) },
    ];
    for (const startWorld of bad) expect(load({ ...t, startWorld }).value.turns).toEqual([]);
    const final = t.frames.at(-1)!;
    const changed = { ...final, world: { ...final.world, docks: final.world.docks.map(d => d.charge ? { ...d, charge: { ...d.charge, uses: 1 } } : d) } };
    expect(load({ ...t, frames: [...t.frames.slice(0, -1), changed] }).value.turns).toEqual([]);
  });
  it("round-trips new lessons, partial deliveries and route failures with their own evaluators", () => {
    const cases: readonly (readonly [Lesson, readonly Action[], boolean])[] = [
      [contextRule, authoredDelivery("cube-a", "dock-2"), true],
      [coordinatedDelivery, pairedDelivery(), true],
      [coordinatedDelivery, authoredDelivery("cube-a", "dock-2"), false],
      [combinedChallenge, pairedDelivery(true), true],
      [combinedChallenge, pairedDelivery(), false],
      [combinedChallenge, pairedDelivery(true, true), false],
    ];
    for (const [lesson, actions, met] of cases) {
      const t = played(lesson, [planOf(...actions)]);
      expect(t.met).toBe(met);
      expect(t.score).toBe(met ? 1000 : null);
      expect(load(t).value.turns).toEqual([t]);
      expect(load(t).notice).toBeNull();
      expect(supportedTurn(t)).toBe(true);
      expect(replayFrames(t)).toEqual(t.frames);
      expect(load({ ...t, met: !met }).value.turns).toEqual([]);
      expect(load({ ...t, evaluator: { id: "first-room-delivery", version: 1 } }).value.turns).toEqual([]);
    }
  });
  it("saves results, evidence, goal and card from the live turn", () => {
    const crossed = played(markedStrip, [crossing]);
    expect(crossed).toMatchObject({ version: 2, lessonId: "marked-strip", lessonVersion: 1, goal: STRIP_LESSON.goal, card: null,
      evaluator: { id: "marked-strip-route", version: 1 }, met: false, score: null, unanswered: null,
      factsBefore: { enteredZoneIds: [], avoidRequestedZoneIds: [], asked: false },
      factsAfter: { enteredZoneIds: ["marked-strip"], avoidRequestedZoneIds: [], asked: false },
      result: { delivered: true, route: "missed", asked: false } });
    const kept = played(markedStrip, [careful]);
    expect(kept).toMatchObject({ met: true, score: 1000, result: { delivered: true, route: "kept", asked: false },
      factsAfter: { enteredZoneIds: [], avoidRequestedZoneIds: ["marked-strip"], asked: false } });
    const clarified = played(taskCard, [askDock, toDock2]);
    expect(clarified).toMatchObject({ card: { dockId: "dock-2", label: "Dock 2" }, met: true, result: { delivered: true, route: null, asked: true } });
    for (const t of [crossed, kept, clarified]) {
      const loaded = load(t);
      expect(loaded.notice).toBeNull();
      expect(loaded.value.turns).toEqual([t]);
      expect(replayFrames(t)).toEqual(t.frames);
      expect(supportedTurn(t)).toBe(true);
    }
  });
  it("keeps an accepted question left unanswered and only committed steps of a stopped trace", () => {
    const unanswered = played(taskCard, [askDock]);
    expect(unanswered).toMatchObject({ outcome: { kind: "stopped", by: "player" }, unanswered: { question: "Which dock?", optionIds: ["dock-1", "dock-2"] },
      factsAfter: { asked: true }, result: { asked: true, delivered: false } });
    expect(load(unanswered).value.turns).toEqual([unanswered]);
    const interrupted = played(markedStrip, [crossing], 2);
    expect(interrupted.frames).toHaveLength(2);
    expect(interrupted.factsAfter.enteredZoneIds).toEqual([]);
    expect(load(interrupted).value.turns).toEqual([interrupted]);
    expect(replayFrames(interrupted)).toEqual(interrupted.frames);
  });
  it("rejects evidence that its own trace or evaluator does not reproduce", () => {
    const t = played(markedStrip, [crossing]), c = played(taskCard, [askDock, toDock2]);
    const noFacts = { enteredZoneIds: [], avoidRequestedZoneIds: [], asked: false };
    for (const bad of [
      { ...t, factsAfter: noFacts }, // the crossing is in the frames
      { ...t, result: { ...t.result, route: "kept" } }, { ...t, met: true }, { ...t, result: { ...t.result, delivered: false } },
      { ...t, factsBefore: { ...noFacts, enteredZoneIds: ["lava"] } }, { ...t, factsAfter: { ...t.factsAfter, extra: 1 } },
      { ...t, unanswered: { question: "Which?", optionIds: [] } }, // not a stopped turn
      { ...t, frames: t.frames.slice(0, 1) }, // fewer frames than the saved evidence implies
      { ...c, card: { dockId: "dock-1", label: "Dock 1" } }, // another card does not reproduce the saved result
      { ...c, card: { dockId: "dock-9", label: "Dock 9" } }, { ...c, card: null }, { ...c, transcript: [] },
      { ...t, goal: "" }, { ...t, evaluator: { id: "marked-strip-route" } }, { ...t, result: { ...t.result, route: "maybe" } },
      { ...t, version: 3 }, { ...t, evaluator: { id: "first-room-delivery", version: 1 } },
    ]) {
      const loaded = load(bad, t);
      expect(loaded.value.turns, JSON.stringify(bad).slice(0, 80)).toEqual([t]);
      expect(loaded.notice).toContain("invalid");
    }
    for (const key of Object.keys(t)) {
      const bad: Record<string, unknown> = { ...t };
      delete bad[key];
      expect(load(bad).value.turns, key).toEqual([]);
    }
  });
  it("rejects a hidden strip crossing even when the supplied facts and score agree", () => {
    const t = played(markedStrip, [crossing]);
    const hidden: EvidenceTurn = { ...t,
      frames: t.frames.filter(f => !(f.world.zones["marked-strip"] ?? []).some(c => c.x === f.world.robot.x && c.y === f.world.robot.y)),
      factsAfter: { ...t.factsAfter, enteredZoneIds: [] }, result: { ...t.result, route: "kept" }, met: true, score: 1000 };
    expect(hidden.frames).toHaveLength(t.frames.length - 1);
    expect(replayFrames(hidden)).toBeNull();
    const loaded = load(hidden, t);
    expect(loaded.value.turns).toEqual([t]);
    expect(loaded.notice).toContain("invalid");
  });
  it("rejects altered steps and incomplete finished plans before displaying their results", () => {
    const t = played(markedStrip, [careful]);
    const first = t.frames[0]!;
    for (const bad of [
      { ...t, frames: t.frames.map((f, i) => i === 1 ? { ...f, world: { ...f.world, energy: 99 } } : f) },
      { ...t, frames: [first, ...t.frames] },
      { ...t, frames: [...t.frames].reverse() },
      // Facts and evaluation agree with this prefix, but an executed turn must include the whole plan.
      { ...t, frames: t.frames.slice(0, 1), result: { ...t.result, delivered: false }, met: false, score: null },
      { ...t, outcome: { kind: "executed", error: "Out of energy." } },
      { ...t, reply: null, outcome: { kind: "runtime_error", message: "Failed." } },
      { ...t, outcome: { kind: "stopped", by: "timeout" } },
      { ...t, outcome: { kind: "stopped", by: "player" }, unanswered: { question: "Which dock?", optionIds: [] } },
    ]) {
      expect(load(bad, t).value.turns).toEqual([t]);
    }
  });
  it("retains every valid stopped prefix and finished plans that cannot take a step", () => {
    const completed = played(markedStrip, [crossing]);
    for (let n = 0; n < completed.frames.length; n++) {
      const stopped = played(markedStrip, [crossing], n);
      expect(load(stopped).value.turns).toEqual([stopped]);
    }
    for (const raw of [
      planOf({ kind: "place", destinationId: "dock-1" }),
      // Already beside A: a valid move can complete without changing the room.
      planOf({ kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }),
      JSON.stringify({ kind: "cannot_complete", reason: "No destination provided." }),
    ]) {
      const t = played(markedStrip, [raw]);
      expect(t.frames).toHaveLength(0);
      expect(load(t).value.turns).toEqual([t]);
    }
  });
  it("keeps turns from unknown lessons or evaluators with an explicit limit", () => {
    const t = played(markedStrip, [crossing]);
    const unknown = { ...t, id: "u1", lessonId: "future-room", lessonVersion: 4, evaluator: { id: "future-rule", version: 2 } };
    expect(load(unknown).value.turns).toEqual([unknown]);
    expect(supportedTurn(unknown)).toBe(false);
    // A familiar evaluator does not make an unfamiliar lesson version supported.
    for (const limited of [{ ...t, lessonVersion: 2 }, { ...t, lessonId: "future-room" }]) {
      expect(load(limited).value.turns).toEqual([limited]);
      expect(supportedTurn(limited)).toBe(false);
    }
    expect(supportedTurn(record({ lessonId: "future-room" }))).toBe(false);
    // Its transition is still checked against its own trace.
    expect(load({ ...unknown, factsAfter: t.factsBefore }).value.turns).toEqual([]);
  });
  it("reads legacy version 1 files and keeps them alongside new turns", () => {
    const legacy = record();
    const p3 = parseSessions(JSON.stringify({ version: 1, turns: [legacy] }));
    expect(p3).toEqual({ value: { version: 2, turns: [legacy] }, notice: null });
    expect(supportedTurn(legacy)).toBe(true);
    const mixed = addTurn(p3.value, played(markedStrip, [careful]));
    expect(parseSessions(JSON.stringify(mixed)).value).toEqual(mixed);
    // A version 1 file cannot contain version 2 turns.
    expect(parseSessions(JSON.stringify({ version: 1, turns: mixed.turns })).value.turns).toEqual([legacy]);
    // Scores keep their version 1 format and keys.
    const best = { "first-room/m": { score: 1000, turns: 1, at: "2026-10-25T00:00:00.000Z" } };
    expect(parseProgress(JSON.stringify({ version: 1, best })).value.best).toEqual(best);
    expect(PROGRESS_VERSION).toBe(1);
  });
});
