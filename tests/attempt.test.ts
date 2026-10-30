import { describe, expect, it } from "vitest";
import { mechanicsFixtures } from "../scripts/mechanics-fixtures.ts";
import { gateOpen } from "../src/domain/world.ts";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt, AttemptEvent } from "../src/application/attempt.ts";
import { noFacts } from "../src/application/facts.ts";
import { createFirstRoom, objectiveComplete } from "../src/lessons/first-room.ts";
import { createStripRoom, STRIP, STRIP_LESSON } from "../src/lessons/marked-strip.ts";
import { createCardRoom } from "../src/lessons/task-card.ts";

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
  it("keeps a delivery plan without place incomplete until the model proposes placement", () => {
    let s = reduce(fresh(), { type: "run", instruction: "Deliver A onto Dock 1", requestId: "r1" });
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: JSON.stringify({
      kind: "plan", interpretation: "Carry A to the dock.",
      actions: [["move_to", "cube-a", []], ["pick_up", "cube-a"], ["move_to", "dock-1", []]],
    }) }));
    expect(s.outcome).toEqual({ kind: "executed", error: null });
    expect(s.plan?.reply.actions).toHaveLength(3);
    expect(s.world.held).toBe("cube-a");
    expect(objectiveComplete(s.world)).toBe(false);
    s = reduce(s, { type: "run", instruction: "Put it down", requestId: "r2" });
    s = runAll(reduce(s, { type: "reply", ticket: ticket(s), raw: JSON.stringify({
      kind: "plan", interpretation: "Place the held cube.", actions: [["place", "dock-1"]],
    }) }));
    expect(objectiveComplete(s.world)).toBe(true);
    expect(s.turns).toBe(2);
  });
  it("executes compact wire actions exactly like saved object actions and rejects malformed tuples before mutation", () => {
    const start = reduce(fresh(), { type: "run", instruction: "Deliver A", requestId: "r" });
    const tuple = JSON.stringify({ kind: "plan", interpretation: "Deliver Red cube A to Dock 1.", actions: [
      ["move_to", "cube-a", []], ["pick_up", "cube-a"], ["move_to", "dock-1", []], ["place", "dock-1"],
    ] });
    const play = (raw: string) => runAll(reduce(start, { type: "reply", ticket: ticket(start), raw }));
    const canonical = play(deliver), compact = play(tuple);
    expect(compact.world).toEqual(canonical.world);
    expect(compact.plan).toEqual(canonical.plan);
    expect(compact.outcome).toEqual(canonical.outcome);
    const rejected = play(JSON.stringify({ kind: "plan", interpretation: "Deliver.", actions: [["pick_up", "cube-a", "extra"]] }));
    expect(rejected.outcome?.kind).toBe("invalid_reply");
    expect(rejected.world).toBe(start.world);
  });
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
  it("repairs lone surrogates in player text so the turn stays saveable and complete pairs are kept", () => {
    let s = apply(fresh(), { type: "run", instruction: " Bring \ud83e the cube 🤖 ", requestId: "r1" });
    expect(s.instruction).toBe("Bring \u{FFFD} the cube 🤖");
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
    s = reduce(s, { type: "answer", text: "Red \udd16 A", requestId: "r2" });
    expect(s.transcript[0]?.answer).toBe("Red \u{FFFD} A");
    const content = pendingRequest(s)?.request.messages.map(m => m.content).join("") ?? "";
    expect(content).not.toMatch(/\p{Cs}/u);
    expect(content).toContain("Bring \u{FFFD} the cube 🤖");
    expect(JSON.parse(JSON.stringify(s.transcript))).toEqual(s.transcript);
    expect(JSON.stringify({ instruction: s.instruction, transcript: s.transcript })).not.toMatch(/\\ud[89a-f]/i);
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

describe("session facts", () => {
  const strip = () => createAttempt(createStripRoom(), STRIP_LESSON.zoneDescriptions, "session-1");
  const plan = (actions: readonly unknown[]) => JSON.stringify({ kind: "plan", interpretation: "Carry A.", actions });
  const pickUp = { kind: "pick_up", objectId: "cube-a" }, place = { kind: "place", destinationId: "dock-1" };
  const toDock = (avoid: boolean) => ({ kind: "move_to", targetId: "dock-1", avoidZoneIds: avoid ? [STRIP] : [] });
  const start = (s: Attempt, raw: string, n = 1) => {
    s = reduce(s, { type: "run", instruction: "Go", requestId: `r${n}` });
    return reduce(s, { type: "reply", ticket: ticket(s), raw });
  };
  // Advance until the robot stands in the strip.
  const advanceUntilStrip = (s: Attempt) => {
    while (s.phase === "executing" && !(s.world.zones[STRIP] ?? []).some(c => c.x === s.world.robot.x && c.y === s.world.robot.y))
      s = reduce(s, { type: "advance" });
    return s;
  };

  it("records a zone only when a committed step enters it", () => {
    let s = start(strip(), plan([pickUp, toDock(false), place]));
    expect(s.phase).toBe("executing");
    // The whole crossing is planned, but nothing is committed yet.
    expect(s.plan?.frames.length).toBeGreaterThan(2);
    expect(s.facts.enteredZoneIds).toEqual([]);
    s = reduce(s, { type: "advance" }); // pick up
    s = reduce(s, { type: "advance" }); // first move, still outside
    expect(s.facts.enteredZoneIds).toEqual([]);
    s = advanceUntilStrip(s);
    expect(s.facts.enteredZoneIds).toEqual([STRIP]);
  });
  it("keeps only committed evidence when stopped before or after a crossing", () => {
    let before = start(strip(), plan([pickUp, toDock(false), place]));
    before = apply(before, { type: "advance" }, { type: "advance" }, { type: "stop" });
    expect(before.facts.enteredZoneIds).toEqual([]);
    let after = advanceUntilStrip(start(strip(), plan([pickUp, toDock(false), place])));
    after = reduce(after, { type: "stop" });
    expect(after.facts.enteredZoneIds).toEqual([STRIP]);
    // A later careful turn cannot remove it.
    after = runAll(start(after, plan([toDock(true), place]), 2));
    expect(after.facts.enteredZoneIds).toEqual([STRIP]);
  });
  it("records requested avoidance separately from the route actually taken", () => {
    const s = runAll(start(strip(), plan([pickUp, toDock(true), place])));
    expect(s.facts).toEqual({ enteredZoneIds: [], avoidRequestedZoneIds: [STRIP], asked: false });
    // Avoiding on one move does not cover another move.
    let t = start(strip(), plan([toDock(true), { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }]));
    t = runAll(t);
    expect(t.facts.avoidRequestedZoneIds).toEqual([STRIP]);
    expect(t.facts.enteredZoneIds).toEqual([STRIP]);
  });
  it("adds nothing for failures, skipped actions or replies that change nothing", () => {
    let s = start(strip(), plan([place]));
    expect(s.outcome).toEqual({ kind: "executed", error: "The robot is not carrying a cube." });
    expect(s.facts.enteredZoneIds).toEqual([]);
    s = reduce(s, { type: "run", instruction: "Go", requestId: "r2" });
    s = reduce(s, { type: "failure", ticket: ticket(s), message: "crashed" });
    expect(s.facts.enteredZoneIds).toEqual([]);
  });
  it("records an accepted question, answered or left unanswered", () => {
    let s = reduce(fresh(), { type: "run", instruction: "Bring the cube to the dock.", requestId: "r1" });
    s = reduce(s, { type: "reply", ticket: ticket(s), raw: ask });
    expect(s.facts.asked).toBe(true);
    const stopped = reduce(s, { type: "stop" });
    expect(stopped.unanswered?.question).toBe("Which cube?");
    expect(stopped.facts.asked).toBe(true);
    // The next turn starts from these facts and clears the unanswered question.
    const next = reduce(stopped, { type: "run", instruction: "Red cube A.", requestId: "r2" });
    expect(next.turnFacts.asked).toBe(true);
    expect(next.unanswered).toBeNull();
    // An answered exchange is not left unanswered.
    const answered = reduce(reduce(s, { type: "answer", text: "Red cube A", requestId: "r2" }), { type: "stop" });
    expect(answered.unanswered).toBeNull();
    expect(answered.transcript).toHaveLength(1);
  });
  it("keeps facts across runtime reloads and clears them on Reset, model change and lesson selection", () => {
    let s = advanceUntilStrip(start(strip(), plan([pickUp, toDock(false), place])));
    s = reduce(s, { type: "stop" });
    const facts = s.facts;
    s = reduce(s, { type: "runtime", modelSessionId: "session-2" });
    expect(s.facts).toBe(facts);
    expect(reduce(s, { type: "reset" }).facts).toEqual(noFacts);
    expect(reduce(s, { type: "model", modelSessionId: "session-3" }).facts).toEqual(noFacts);
    const selected = reduce(s, { type: "select", initial: createCardRoom(), zoneDescriptions: {} });
    expect(selected.facts).toEqual(noFacts);
    expect(selected.world).toEqual(createCardRoom());
    expect(selected.turns).toBe(0);
  });
  it("ignores lesson selection while busy and rejects replies from the previous lesson", () => {
    const running = reduce(strip(), { type: "run", instruction: "Go", requestId: "r1" });
    expect(reduce(running, { type: "select", initial: createCardRoom(), zoneDescriptions: {} })).toBe(running);
    const old = ticket(running);
    let s = reduce(running, { type: "stop" });
    s = reduce(s, { type: "select", initial: createCardRoom(), zoneDescriptions: {} });
    expect(reduce(s, { type: "reply", ticket: old, raw: plan([pickUp]) })).toBe(s);
    s = reduce(s, { type: "run", instruction: "Go", requestId: "r1" });
    // Even a reused request ID cannot match: attempt and revision moved on.
    expect(reduce(s, { type: "reply", ticket: old, raw: plan([pickUp]) })).toBe(s);
    expect(pendingRequest(s)?.request.messages[1]?.content).toContain('"dock-2"');
  });
});
describe("committed equipment state", () => {
  it("does not charge or power a plate until its placement frame commits", () => {
    for (const index of [0, 3]) {
      const { lesson, stages } = mechanicsFixtures[index]!;
      const initial = lesson.info.create();
      let s = createAttempt(initial, lesson.info.zoneDescriptions, "equipment-test");
      s = reduce(s, { type: "run", instruction: "First stage", requestId: "r" });
      s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "plan", interpretation: "First stage", actions: stages[0] }) });
      expect(s.world).toBe(initial);
      while (s.cursor < s.plan!.frames.length - 1) s = reduce(s, { type: "advance" });
      expect(s.phase).toBe("executing");
      if (index === 0) expect(gateOpen(s.world, s.world.gates![0]!)).toBe(false);
      else expect(s.world.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(1);
      const stopped = reduce(s, { type: "stop" });
      expect(stopped.world).toBe(s.world);
      const committed = reduce(s, { type: "advance" });
      if (index === 0) expect(gateOpen(committed.world, committed.world.gates![0]!)).toBe(true);
      else expect(committed.world.docks.find(d => d.id === "dock-4")?.charge?.uses).toBe(0);
      expect(reduce(committed, { type: "reset" }).world).toEqual(initial);
      expect(reduce(stopped, { type: "runtime", modelSessionId: "reloaded" }).world).toBe(stopped.world);
    }
  });
});
