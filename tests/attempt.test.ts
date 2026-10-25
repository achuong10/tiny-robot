import { describe, expect, it } from "vitest";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt, AttemptEvent } from "../src/application/attempt.ts";
import { createFirstRoom, objectiveComplete } from "../src/lessons/first-room.ts";

const deliver = JSON.stringify({
  kind: "plan", interpretation: "Deliver Red cube A to Dock 1.",
  actions: [
    { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-a" },
    { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" },
  ],
});
const ask = JSON.stringify({ kind: "clarify", question: "Which cube?", optionIds: ["cube-a", "cube-b"] });
const fresh = () => createAttempt(createFirstRoom(), {}, "session-1");
const apply = (s: Attempt, ...events: AttemptEvent[]) => events.reduce(reduce, s);
const ticket = (s: Attempt) => { if (!s.pending) throw new Error("no pending request"); return s.pending; };
const runAll = (s: Attempt) => { while (s.phase === "executing") s = reduce(s, { type: "advance" }); return s; };

describe("attempt lifecycle", () => {
  it("preserves the lesson across runtime failure and reload, rejecting stale replies", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = apply(s, { type: "reply", ticket: ticket(s), raw: deliver }, { type: "advance" }, { type: "advance" }, { type: "stop" });
    const partial = s.world;
    s = reduce(s, { type: "run", instruction: "Finish", requestId: "r2" });
    const old = ticket(s);
    s = reduce(s, { type: "failure", ticket: old, message: "crashed" });
    const outcome = s.outcome;
    s = reduce(s, { type: "runtime", modelSessionId: null });
    expect(s.world).toBe(partial);
    expect(s.turns).toBe(2);
    expect(s.outcome).toBe(outcome);
    expect(reduce(s, { type: "run", instruction: "Finish", requestId: "r3" }).notice).toBe("No model is ready.");
    s = reduce(s, { type: "runtime", modelSessionId: "session-2" });
    expect(s.world).toBe(partial);
    expect(s.turns).toBe(2);
    expect(s.outcome).toBe(outcome);
    s = reduce(s, { type: "run", instruction: "Finish", requestId: "r3" });
    expect(s.turns).toBe(3);
    expect(pendingRequest(s)?.ticket.modelSessionId).toBe("session-2");
    expect(reduce(s, { type: "reply", ticket: old, raw: deliver })).toBe(s);
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: JSON.stringify({ kind: "plan", interpretation: "Finish.",
      actions: [{ kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" }] }) }));
    expect(objectiveComplete(s.world)).toBe(true);
    expect(s.world.energy).toBe(33);
  });
  it("runs a valid plan through executing to a finished delivery", () => {
    let s = apply(fresh(), { type: "run", instruction: "Put Red cube A on Dock 1.", requestId: "r1" });
    expect(s.phase).toBe("generating");
    expect(pendingRequest(s)?.ticket).toEqual({ requestId: "r1", attemptId: 1, modelSessionId: "session-1", revision: 1 });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: deliver });
    expect(s.phase).toBe("executing");
    expect(s.world).toBe(s.initial);
    s = runAll(s);
    expect(s.phase).toBe("finished");
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    expect(objectiveComplete(s.world)).toBe(true);
    expect(s.cursor).toBe(7);
  });
  it("ignores a second Run while a request is active", () => {
    const s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    expect(reduce(s, { type: "run", instruction: "Again", requestId: "r2" })).toBe(s);
  });
  it("ignores late replies after stop, reset or a model change", () => {
    const generating = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    const old = ticket(generating);
    const stopped = reduce(generating, { type: "stop" });
    expect(stopped.outcome).toEqual({ kind: "stopped", by: "player" });
    expect(reduce(stopped, { type: "reply", ticket: old, raw: deliver })).toBe(stopped);
    const reset = reduce(generating, { type: "reset" });
    expect(reduce(reset, { type: "reply", ticket: old, raw: deliver })).toBe(reset);
    const switched = apply(stopped, { type: "model", modelSessionId: "session-2" }, { type: "run", instruction: "Go", requestId: "r1" });
    expect(reduce(switched, { type: "reply", ticket: old, raw: deliver })).toBe(switched);
  });
  it("rejects a reply whose identity differs in any field", () => {
    const s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    for (const change of [{ requestId: "r0" }, { attemptId: 9 }, { modelSessionId: "other" }, { revision: 0 }]) {
      expect(reduce(s, { type: "reply", ticket: { ...ticket(s), ...change }, raw: deliver })).toBe(s);
    }
  });
  it("finishes an invalid reply without touching the world", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: deliver.slice(0, 50) });
    expect(s.phase).toBe("finished");
    expect(s.outcome?.kind).toBe("invalid_reply");
    expect(s.world).toBe(s.initial);
  });
  it("continues after an answered question with the visible transcript", () => {
    let s = apply(fresh(), { type: "run", instruction: "Bring the cube to the dock.", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
    expect(s.phase).toBe("clarifying");
    expect(s.question?.question).toBe("Which cube?");
    s = reduce(s, { type: "answer", text: "Red cube A", requestId: "r2" });
    expect(s.phase).toBe("generating");
    expect(pendingRequest(s)?.request.messages.at(-1)).toEqual({ role: "user", content: "Answer: Red cube A" });
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    expect(objectiveComplete(s.world)).toBe(true);
    expect(s.transcript).toHaveLength(1);
  });
  it("stops at the clarification limit instead of looping", () => {
    let s = apply(fresh(), { type: "run", instruction: "Bring the cube to the dock.", requestId: "r0" });
    for (let round = 1; round <= 3; round++) {
      s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
      s = reduce(s, { type: "answer", text: "Not sure", requestId: `r${round}` });
    }
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
    expect(s.outcome).toEqual({ kind: "clarification_limit" });
    expect(s.pending).toBeNull();
  });
  it("continues the next turn from the world a stopped turn left behind", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = apply(s, { type: "reply", ticket: ticket(s), raw: deliver }, { type: "advance" }, { type: "advance" }, { type: "stop" });
    expect(s.phase).toBe("stopped");
    expect(s.world.held).toBe("cube-a");
    expect(s.world.energy).toBe(38);
    const partial = s.world;
    s = reduce(s, { type: "run", instruction: "Now put it on Dock 1.", requestId: "r2" });
    expect(s.turns).toBe(2);
    expect(s.attemptId).toBe(2);
    expect(s.turnStart).toBe(partial);
    expect(s.world).toBe(partial);
    expect(pendingRequest(s)?.request.messages[1]?.content).toContain('"holding":"cube-a"');
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: JSON.stringify({ kind: "plan", interpretation: "Place cube A on Dock 1.",
      actions: [{ kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" }] }) }));
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    expect(objectiveComplete(s.world)).toBe(true);
    expect(s.world.energy).toBe(33);
  });
  it("counts each Run as one turn, not each clarification reply", () => {
    let s = apply(fresh(), { type: "run", instruction: "Bring the cube to the dock.", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
    s = reduce(s, { type: "answer", text: "Red cube A", requestId: "r2" });
    expect(s.turns).toBe(1);
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    expect(s.turns).toBe(1);
    s = reduce(s, { type: "run", instruction: "Go", requestId: "r3" });
    expect(s.turns).toBe(2);
    expect(s.transcript).toEqual([]);
  });
  it("starts the next turn from a finished turn's result", () => {
    let s = apply(fresh(), { type: "run", instruction: "Put Red cube A on Dock 1.", requestId: "r1" });
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    const delivered = s.world;
    s = reduce(s, { type: "run", instruction: "Do it again.", requestId: "r2" });
    expect(s.turnStart).toBe(delivered);
    // Replayed from the delivered room, the same plan needs no walking: the
    // robot lifts A off Dock 1 and sets it back (2 steps, 33 to 31 energy).
    // From the starting room it would take 7 steps and end at 33.
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    expect(s.cursor).toBe(2);
    expect(s.world.energy).toBe(31);
    expect(objectiveComplete(s.world)).toBe(true);
  });
  it("leaves the world unchanged by a turn stopped during inference", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = runAll(apply(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    const after = s.world;
    s = apply(s, { type: "run", instruction: "Go", requestId: "r2" }, { type: "stop" });
    expect(s.world).toBe(after);
    expect(s.turns).toBe(2);
  });
  it("resets the room and the turn count to the starting snapshot", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: deliver }));
    s = apply(s, { type: "run", instruction: "Go", requestId: "r2" }, { type: "stop" }, { type: "reset" });
    expect(s.phase).toBe("ready");
    expect(s.turns).toBe(0);
    expect(s.world).toBe(s.initial);
    expect(s.turnStart).toBe(s.initial);
    s = reduce(s, { type: "run", instruction: "Go", requestId: "r3" });
    expect(s.turns).toBe(1);
    expect(s.turnStart).toBe(s.initial);
  });
  it("starts a new session when the model changes, so a score belongs to one model", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = apply(s, { type: "reply", ticket: ticket(s), raw: deliver }, { type: "advance" }, { type: "advance" }, { type: "stop" });
    expect(s.turns).toBe(1);
    expect(s.world.held).toBe("cube-a");
    // Switching during a turn is ignored; the UI must stop first.
    const running = reduce(s, { type: "run", instruction: "Go", requestId: "r2" });
    expect(reduce(running, { type: "model", modelSessionId: "session-2" })).toBe(running);
    // Re-selecting the same model keeps progress.
    expect(reduce(s, { type: "model", modelSessionId: "session-1" }).world).toBe(s.world);
    s = reduce(s, { type: "model", modelSessionId: "session-2" });
    expect(s.modelSessionId).toBe("session-2");
    expect(s.phase).toBe("ready");
    expect(s.turns).toBe(0);
    expect(s.world).toBe(s.initial);
    expect(s.turnStart).toBe(s.initial);
    s = reduce(s, { type: "run", instruction: "Go", requestId: "r3" });
    expect(s.turns).toBe(1);
    expect(pendingRequest(s)?.ticket.modelSessionId).toBe("session-2");
  });
  it("does not count a Run rejected for invalid input", () => {
    const s = reduce(fresh(), { type: "run", instruction: "   ", requestId: "r1" });
    expect(s.turns).toBe(0);
  });
  it("applies only matching timeouts and runtime failures", () => {
    const s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    expect(reduce(s, { type: "timeout", ticket: { ...ticket(s), requestId: "old" } })).toBe(s);
    expect(reduce(s, { type: "timeout", ticket: ticket(s) }).outcome).toEqual({ kind: "stopped", by: "timeout" });
    expect(reduce(s, { type: "failure", ticket: ticket(s), message: "crashed" }).outcome).toEqual({ kind: "runtime_error", message: "crashed" });
  });
  it("requires a ready model and a valid instruction", () => {
    expect(reduce(createAttempt(createFirstRoom(), {}, null), { type: "run", instruction: "Go", requestId: "r1" }).notice).toBe("No model is ready.");
    const s = reduce(fresh(), { type: "run", instruction: "   ", requestId: "r1" });
    expect(s.phase).toBe("ready");
    expect(s.notice).toBe("Write an instruction first.");
  });
  it("records an immediately impossible plan without executing anything", () => {
    let s = apply(fresh(), { type: "run", instruction: "Go", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: JSON.stringify({ kind: "plan", interpretation: "Place now.", actions: [{ kind: "place", destinationId: "dock-1" }] }) });
    expect(s.phase).toBe("finished");
    expect(s.outcome).toEqual({ kind: "executed", error: "The robot is not carrying a cube." });
    expect(s.world).toBe(s.initial);
  });
});
