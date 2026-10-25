import { describe, expect, it } from "vitest";
import { runPlan } from "../src/domain/world.ts";
import { createFirstRoom, scriptedDelivery } from "../src/lessons/first-room.ts";
import { PROTOCOL_VERSION } from "../src/inference/contract.ts";
import { PROMPT_VERSION } from "../src/inference/request.ts";
import { addTurn, emptyProgress, emptySessions, KEEP_TURNS, parseProgress, parseSessions, recordBest, replayAdvance, replayFinished, replayFrames,
  replayWorld, sameRequestContract } from "../src/storage/records.ts";
import type { Replay, TurnRecord } from "../src/storage/records.ts";

const room = createFirstRoom();
const actions = scriptedDelivery("cube-a");
const frames = runPlan(room, actions).frames;
const record = (over: Partial<TurnRecord> = {}): TurnRecord => ({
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
    expect(parseSessions(JSON.stringify({ version: 2, turns: [] })).notice).toContain("unsupported version");
    expect(parseProgress(null)).toEqual({ value: emptyProgress, notice: null });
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
