import { runPlan } from "../domain/world.ts";
import type { Frame, World } from "../domain/world.ts";
import { afterPlan, afterQuestion, afterStep, noFacts } from "./facts.ts";
import type { SessionFacts } from "./facts.ts";
import { LIMITS, parseReply, wellFormed } from "../inference/contract.ts";
import type { Reply } from "../inference/contract.ts";
import { buildRequest } from "../inference/request.ts";
import type { Exchange, ModelRequest } from "../inference/request.ts";
import { observe } from "../lessons/observation.ts";

// Attempt lifecycle as a pure reducer. A lesson session is a series of turns:
// each Run is one turn, planned and executed from the world the previous turn
// left behind. Reset restores the starting snapshot and the turn count.
// Session facts (zones entered, avoidance requested, questions asked) build up
// across turns at commit boundaries; Reset and lesson selection clear them.
// Transport issues request IDs; a reply is eligible only while request,
// attempt, model session and world revision all still match. Anything else is
// a late or stale reply and changes nothing.

export type Ticket = Readonly<{ requestId: string; attemptId: number; modelSessionId: string; revision: number }>;
export type Outcome =
  | Readonly<{ kind: "executed"; error: string | null }>
  | Readonly<{ kind: "cannot_complete"; reason: string }>
  | Readonly<{ kind: "invalid_reply"; error: string }>
  | Readonly<{ kind: "clarification_limit" }>
  | Readonly<{ kind: "runtime_error"; message: string }>
  | Readonly<{ kind: "stopped"; by: "player" | "timeout" }>;
type Question = Extract<Reply, { kind: "clarify" }>;
type Plan = Readonly<{ reply: Extract<Reply, { kind: "plan" }>; frames: readonly Frame[]; error: string | null }>;

export type Attempt = Readonly<{
  phase: "ready" | "generating" | "clarifying" | "executing" | "finished" | "stopped";
  initial: World; turnStart: World; world: World; zoneDescriptions: Readonly<Record<string, string>>;
  turns: number; attemptId: number; revision: number; modelSessionId: string | null;
  instruction: string; transcript: readonly Exchange[]; question: Question | null;
  pending: Ticket | null; plan: Plan | null; cursor: number;
  outcome: Outcome | null; notice: string | null;
  facts: SessionFacts; turnFacts: SessionFacts; unanswered: Question | null;
}>;

export type AttemptEvent =
  | Readonly<{ type: "run"; instruction: string; requestId: string }>
  | Readonly<{ type: "reply"; ticket: Ticket; raw: string }>
  | Readonly<{ type: "failure"; ticket: Ticket; message: string }>
  | Readonly<{ type: "timeout"; ticket: Ticket }>
  | Readonly<{ type: "answer"; text: string; requestId: string }>
  | Readonly<{ type: "advance" }>
  | Readonly<{ type: "stop" }>
  | Readonly<{ type: "reset" }>
  | Readonly<{ type: "select"; initial: World; zoneDescriptions: Readonly<Record<string, string>> }>
  | Readonly<{ type: "runtime"; modelSessionId: string | null }>
  | Readonly<{ type: "model"; modelSessionId: string | null; force?: boolean }>;

export function createAttempt(initial: World, zoneDescriptions: Readonly<Record<string, string>>, modelSessionId: string | null): Attempt {
  return { phase: "ready", initial, turnStart: initial, world: initial, zoneDescriptions, turns: 0, attemptId: 0, revision: 0, modelSessionId,
    instruction: "", transcript: [], question: null, pending: null, plan: null, cursor: 0, outcome: null, notice: null,
    facts: noFacts, turnFacts: noFacts, unanswered: null };
}

const sameTicket = (a: Ticket | null, b: Ticket): boolean => a !== null && a.requestId === b.requestId &&
  a.attemptId === b.attemptId && a.modelSessionId === b.modelSessionId && a.revision === b.revision;

// Back to the starting snapshot with no turns taken.
const restart = (s: Attempt): Attempt => ({ ...s, phase: "ready", turnStart: s.initial, world: s.initial, turns: 0,
  revision: s.revision + 1, instruction: "", transcript: [], question: null, pending: null, plan: null, cursor: 0, outcome: null, notice: null,
  facts: noFacts, turnFacts: noFacts, unanswered: null });

const finish = (s: Attempt, outcome: Outcome): Attempt => ({ ...s, phase: "finished", pending: null, question: null, outcome });

const validInput = (s: Attempt, world: World, instruction: string, transcript: readonly Exchange[]): string | null => {
  const built = buildRequest({ observation: observe(world, s.zoneDescriptions), instruction, transcript });
  return built.ok ? null : built.error;
};

export function reduce(s: Attempt, e: AttemptEvent): Attempt {
  switch (e.type) {
    case "run": {
      if (s.phase === "generating" || s.phase === "clarifying" || s.phase === "executing") return s;
      if (s.modelSessionId === null) return { ...s, notice: "No model is ready." };
      const instruction = wellFormed(e.instruction).trim();
      const notice = validInput(s, s.world, instruction, []);
      if (notice !== null) return { ...s, notice };
      // A new turn continues from the current world, partial progress included.
      const attemptId = s.attemptId + 1, revision = s.revision + 1;
      return { ...s, phase: "generating", turnStart: s.world, turns: s.turns + 1, attemptId, revision, instruction,
        transcript: [], question: null, plan: null, cursor: 0, outcome: null, notice: null, turnFacts: s.facts, unanswered: null,
        pending: { requestId: e.requestId, attemptId, modelSessionId: s.modelSessionId, revision } };
    }
    case "reply": {
      if (s.phase !== "generating" || !sameTicket(s.pending, e.ticket)) return s;
      const parsed = parseReply(e.raw, observe(s.turnStart, s.zoneDescriptions));
      if (!parsed.ok) return finish(s, { kind: "invalid_reply", error: parsed.error });
      const reply = parsed.reply;
      if (reply.kind === "cannot_complete") return finish(s, { kind: "cannot_complete", reason: reply.reason });
      if (reply.kind === "clarify") {
        if (s.transcript.length >= LIMITS.rounds) return finish(s, { kind: "clarification_limit" });
        return { ...s, phase: "clarifying", pending: null, question: reply, facts: afterQuestion(s.facts) };
      }
      const result = runPlan(s.turnStart, reply.actions);
      const plan: Plan = { reply, frames: result.frames, error: result.error };
      const facts = afterPlan(s.facts, s.turnStart, reply);
      if (result.frames.length === 0) return { ...finish(s, { kind: "executed", error: result.error }), plan, facts };
      return { ...s, phase: "executing", pending: null, plan, cursor: 0, facts };
    }
    case "failure":
      return s.phase === "generating" && sameTicket(s.pending, e.ticket) ? finish(s, { kind: "runtime_error", message: e.message }) : s;
    case "timeout":
      return s.phase === "generating" && sameTicket(s.pending, e.ticket)
        ? { ...s, phase: "stopped", pending: null, outcome: { kind: "stopped", by: "timeout" } } : s;
    case "answer": {
      if (s.phase !== "clarifying" || s.question === null || s.modelSessionId === null) return s;
      const transcript = [...s.transcript, { question: s.question.question, optionIds: s.question.optionIds, answer: wellFormed(e.text).trim() }];
      const notice = validInput(s, s.turnStart, s.instruction, transcript);
      if (notice !== null) return { ...s, notice };
      return { ...s, phase: "generating", transcript, question: null, notice: null,
        pending: { requestId: e.requestId, attemptId: s.attemptId, modelSessionId: s.modelSessionId, revision: s.revision } };
    }
    case "advance": {
      if (s.phase !== "executing" || s.plan === null) return s;
      const cursor = s.cursor + 1;
      const world = s.plan.frames[cursor - 1]?.world ?? s.world;
      // Movement evidence comes only from the step just committed.
      const facts = afterStep(s.facts, s.world, world);
      if (cursor < s.plan.frames.length) return { ...s, cursor, world, facts };
      return { ...finish(s, { kind: "executed", error: s.plan.error }), cursor, world, facts };
    }
    case "stop":
      // Inference output is discarded; completed microsteps are kept. An
      // accepted question left without an answer stays on the turn's record.
      if (s.phase !== "generating" && s.phase !== "clarifying" && s.phase !== "executing") return s;
      return { ...s, phase: "stopped", pending: null, question: null, outcome: { kind: "stopped", by: "player" },
        unanswered: s.phase === "clarifying" ? s.question : null };
    case "reset":
      return restart(s);
    case "select":
      // Another lesson: its starting room and a fresh session. Counters keep
      // increasing, so a reply ticketed for the previous lesson cannot match.
      if (s.phase === "generating" || s.phase === "clarifying" || s.phase === "executing") return s;
      return { ...restart(s), initial: e.initial, turnStart: e.initial, world: e.initial, zoneDescriptions: e.zoneDescriptions };
    case "runtime":
      // Losing/reloading the same model changes transport identity, not the
      // scored lesson. Keep the room, turn count and completed turn outcome.
      if (s.phase === "generating" || s.phase === "clarifying" || s.phase === "executing") return s;
      return e.modelSessionId === s.modelSessionId ? s
        : { ...s, modelSessionId: e.modelSessionId, revision: s.revision + 1, pending: null, notice: null };
    case "model":
      if (s.phase === "generating" || s.phase === "clarifying" || s.phase === "executing") return s;
      // A different model starts a new session so a score belongs to one model.
      return !e.force && e.modelSessionId === s.modelSessionId ? { ...s, notice: null } : { ...restart(s), modelSessionId: e.modelSessionId };
  }
}

// The request the transport should send for the pending ticket, if any.
export function pendingRequest(s: Attempt): Readonly<{ ticket: Ticket; request: ModelRequest }> | null {
  if (s.phase !== "generating" || s.pending === null) return null;
  const built = buildRequest({ observation: observe(s.turnStart, s.zoneDescriptions), instruction: s.instruction, transcript: s.transcript });
  return built.ok ? { ticket: s.pending, request: built.request } : null;
}
