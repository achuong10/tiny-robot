import type { Attempt, Outcome } from "../application/attempt.ts";
import { turnFacts } from "../application/facts.ts";
import type { SessionFacts } from "../application/facts.ts";
import { gateOpen, gatePowered, runPlan } from "../domain/world.ts";
import type { Cell, Frame, Gate, Lane, World } from "../domain/world.ts";
import { LIMITS, parseReply, PROTOCOL_VERSION } from "../inference/contract.ts";
import type { Reply } from "../inference/contract.ts";
import { PROMPT_VERSION } from "../inference/request.ts";
import type { Exchange } from "../inference/request.ts";
import { validSettings } from "../inference/settings.ts";
import type { GenerationSettings } from "../inference/settings.ts";
import type { Card, Lesson } from "../lessons/lesson.ts";
import { observe } from "../lessons/observation.ts";
import { knownEvaluator, LESSONS, savedEvaluator } from "../lessons/registry.ts";

// Versioned local records. Turns keep what the attempt actually did, so a
// saved turn replays from its starting room without inference.
// Turn version 1 (P3, lesson 1 only) has no session evidence. Version 2 adds
// the evaluator, the goal and private card shown to the player, cumulative
// session facts before and after the turn, and any accepted question left
// unanswered. Sessions version 2 holds turns of either version; scores keep
// their version 1 format and lessonId/modelId keys.
// Version 3 records exact generation settings and how many exchanges were
// supplied for a comparison, distinct from questions actually asked in that run.

export const TURN_VERSION = 3;
export const SESSIONS_VERSION = 2;
export const PROGRESS_VERSION = 1;
export const KEEP_TURNS = 20;

type TurnBase = Readonly<{
  id: string; sessionId: string; lessonId: string; lessonVersion: number; turn: number; at: string;
  model: Readonly<{ id: string; name: string; sha256: string; backend: string; runtimeBuild: string; multiplier: number }>;
  protocol: string; promptVersion: string; instruction: string; transcript: readonly Exchange[];
  reply: Reply | null; outcome: Outcome; startWorld: World; frames: readonly Frame[];
  met: boolean; score: number | null;
  timings: readonly Readonly<{ ms: number; firstTokenMs: number | null; completionTokens: number | null }>[];
}>;
export type LegacyTurn = TurnBase & Readonly<{ version: 1 }>;
export type TurnResult = Readonly<{ delivered: boolean; route: "kept" | "missed" | null; asked: boolean }>;
export type EvidenceTurn = TurnBase & Readonly<{
  version: 2 | 3; settings?: GenerationSettings; suppliedExchanges?: number; goal: string; card: Card | null; evaluator: Readonly<{ id: string; version: number }>;
  factsBefore: SessionFacts; factsAfter: SessionFacts;
  unanswered: Readonly<{ question: string; optionIds: readonly string[] }> | null; result: TurnResult;
}>;
export type TurnRecord = LegacyTurn | EvidenceTurn;
export type Sessions = Readonly<{ version: 2; turns: readonly TurnRecord[] }>;
export type Best = Readonly<{ score: number; turns: number; at: string }>;
export type Progress = Readonly<{ version: 1; best: Readonly<Record<string, Best>> }>;

export const emptySessions: Sessions = { version: 2, turns: [] };
export const emptyProgress: Progress = { version: 1, best: {} };

const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string";
const nonempty = (v: unknown): v is string => text(v) && v.trim().length > 0;
const number = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const integer = (v: unknown): v is number => number(v) && Number.isSafeInteger(v);
const nullableNumber = (v: unknown): boolean => v === null || number(v);
const nullableText = (v: unknown): boolean => v === null || text(v);
const cell = (v: unknown, size: number): v is Cell => object(v) && integer(v.x) && integer(v.y) && v.x < size && v.y < size;
const cellKey = (c: Cell): string => `${c.x},${c.y}`;
const unique = (values: readonly string[]): boolean => new Set(values).size === values.length;

// Validate persisted JSON before it reaches rendering or simulation. Version 1
// stores a 6 x 6 room; IDs and occupancy must describe a coherent snapshot.
function world(v: unknown): v is World {
  if (!object(v) || !integer(v.size) || v.size < 6 || v.size > 8 || !cell(v.robot, v.size) || !integer(v.energy) || !nullableText(v.held) ||
      !Array.isArray(v.cubes) || !Array.isArray(v.docks) || !Array.isArray(v.walls) || !object(v.zones)) return false;
  const cubes = v.cubes, docks = v.docks, walls = v.walls, size = v.size;
  if (!cubes.every((c): c is World["cubes"][number] => object(c) && nonempty(c.id) && nonempty(c.label) && (c.cell === null || cell(c.cell, size)) &&
        (!Object.hasOwn(c, "moveCost") || c.moveCost === 2)) ||
      !docks.every((d): d is World["docks"][number] => object(d) && nonempty(d.id) && nonempty(d.label) && cell(d.cell, size) &&
        (!Object.hasOwn(d, "charge") || object(d.charge) && Object.keys(d.charge).length === 2 &&
          integer(d.charge.amount) && d.charge.amount > 0 && d.charge.amount <= 100 && integer(d.charge.uses) && d.charge.uses <= 4)) ||
      !walls.every((c): c is Cell => cell(c, size)) ||
      !Object.entries(v.zones).every(([id, cells]) => nonempty(id) && Array.isArray(cells) && cells.every(c => cell(c, size)))) return false;
  const list = (value: unknown, allowed: readonly string[]) => Array.isArray(value) && value.length > 0 &&
    value.every(id => typeof id === "string" && allowed.includes(id)) && unique(value as string[]);
  if (!docks.every(d => (!Object.hasOwn(d, "accepts") || list(d.accepts, cubes.map(c => c.id))) &&
    (!Object.hasOwn(d, "transferTo") || nonempty(d.transferTo) && d.transferTo !== d.id && !d.charge &&
      docks.some(to => to.id === d.transferTo && !Object.hasOwn(to, "transferTo"))))) return false;
  if (Object.hasOwn(v, "gates") && (!Array.isArray(v.gates) || v.gates.length > size * size || !v.gates.every((g): g is Gate =>
    object(g) && Object.keys(g).every(k => ["id", "label", "cell", "plateId", "requires", "latch", "latched"].includes(k)) &&
    nonempty(g.id) && nonempty(g.label) && cell(g.cell, size) && nonempty(g.plateId) && docks.some(d => d.id === g.plateId) &&
    (!Object.hasOwn(g, "requires") || list(g.requires, docks.filter(d => d.id !== g.plateId).map(d => d.id))) &&
    (Object.hasOwn(g, "latch") ? g.latch === true && typeof g.latched === "boolean" : !Object.hasOwn(g, "latched"))))) return false;
  if (Object.hasOwn(v, "lanes") && (!Array.isArray(v.lanes) || v.lanes.length > size * size || !v.lanes.every((l): l is Lane =>
    object(l) && Object.keys(l).length === 2 && cell(l.cell, size) && ["north", "west", "east", "south"].includes(l.direction as string)) ||
    !unique(v.lanes.map(l => cellKey((l as Lane).cell))))) return false;
  const gates = (v.gates ?? []) as readonly Gate[];
  const ids = [...cubes.map(c => c.id), ...docks.map(d => d.id), ...Object.keys(v.zones), ...gates.map(g => g.id)];
  const occupied = [...walls.map(cellKey), ...cubes.flatMap(c => c.cell ? [cellKey(c.cell)] : [])];
  const carried = cubes.filter(c => c.cell === null);
  const snapshot = v as unknown as World;
  return unique(ids) && unique(occupied) && unique(docks.map(d => cellKey(d.cell))) &&
    docks.every(d => !walls.some(p => cellKey(p) === cellKey(d.cell))) && unique(gates.map(g => cellKey(g.cell))) &&
    gates.every(g => !occupied.includes(cellKey(g.cell)) && !docks.some(d => cellKey(d.cell) === cellKey(g.cell)) &&
      (!g.latch || !gatePowered(snapshot, g) || g.latched) &&
      (gateOpen(snapshot, g) || cellKey(g.cell) !== cellKey(v.robot as Cell))) &&
    (snapshot.lanes ?? []).every(l => !walls.some(p => cellKey(p) === cellKey(l.cell))) && !occupied.includes(cellKey(v.robot)) &&
    (v.held === null ? carried.length === 0 : carried.length === 1 && carried[0]?.id === v.held);
}

function outcome(v: unknown): v is Outcome {
  if (!object(v)) return false;
  switch (v.kind) {
    case "executed": return nullableText(v.error);
    case "cannot_complete": return text(v.reason);
    case "invalid_reply": return text(v.error);
    case "clarification_limit": return true;
    case "runtime_error": return text(v.message);
    case "stopped": return v.by === "player" || v.by === "timeout";
    default: return false;
  }
}

function base(v: unknown): v is TurnBase & Record<string, unknown> {
  if (!object(v) || !nonempty(v.id) || !nonempty(v.sessionId) || !nonempty(v.lessonId) ||
      !integer(v.lessonVersion) || v.lessonVersion < 1 || !integer(v.turn) || v.turn < 1 ||
      !text(v.at) || !Number.isFinite(Date.parse(v.at)) || !nonempty(v.protocol) || !nonempty(v.promptVersion) ||
      !text(v.instruction) || !world(v.startWorld) || !outcome(v.outcome) || typeof v.met !== "boolean" || !nullableNumber(v.score)) return false;
  const m = v.model;
  if (!object(m) || ![m.id, m.name, m.sha256, m.backend, m.runtimeBuild].every(nonempty) || !number(m.multiplier) || m.multiplier === 0) return false;
  if (!Array.isArray(v.transcript) || v.transcript.length > LIMITS.rounds || !v.transcript.every(x =>
    object(x) && text(x.question) && text(x.answer) && Array.isArray(x.optionIds) && x.optionIds.every(text))) return false;
  if (!Array.isArray(v.frames) || v.frames.length > LIMITS.actions * v.startWorld.size ** 2 || !v.frames.every(f => object(f) && text(f.description) && world(f.world))) return false;
  if (!Array.isArray(v.timings) || !v.timings.every(t => object(t) && number(t.ms) && nullableNumber(t.firstTokenMs) && nullableNumber(t.completionTokens))) return false;
  // Network tuples are normalized by parseReply before saving. A saved record
  // must still contain canonical Action objects; a parseable wire reply alone
  // does not prove that the original persisted value has that runtime shape.
  if (object(v.reply) && v.reply.kind === "plan" && Array.isArray(v.reply.actions) && v.reply.actions.some(Array.isArray)) return false;
  return v.reply === null || parseReply(JSON.stringify(v.reply), observe(v.startWorld, {})).ok;
}

const ids = (v: unknown, allowed: readonly string[]): v is string[] =>
  Array.isArray(v) && v.every(id => text(id) && allowed.includes(id)) && unique(v);
const facts = (v: unknown, zones: readonly string[]): v is SessionFacts => object(v) && Object.keys(v).length === 3 &&
  ids(v.enteredZoneIds, zones) && ids(v.avoidRequestedZoneIds, zones) && typeof v.asked === "boolean";
const sameFacts = (a: SessionFacts, b: SessionFacts): boolean => JSON.stringify(a) === JSON.stringify(b);

// Finished plans own the complete simulation result. Only a player-stopped
// plan may retain a prefix; inference failures cannot have committed frames.
function validTrace(t: TurnBase): boolean {
  if (t.reply?.kind !== "plan") return t.frames.length === 0 && t.outcome.kind !== "executed";
  const result = runPlan(t.startWorld, t.reply.actions);
  if (t.outcome.kind === "executed")
    return t.outcome.error === result.error && JSON.stringify(t.frames) === JSON.stringify(result.frames);
  return t.outcome.kind === "stopped" && t.outcome.by === "player" &&
    JSON.stringify(t.frames) === JSON.stringify(result.frames.slice(0, t.frames.length));
}

// Version 2 evidence must be the transition its own trace implies: the
// starting facts plus the committed frames, accepted plan and question use.
// A known evaluator must also reproduce the saved results from the saved card.
function evidence(v: TurnBase & Record<string, unknown>): boolean {
  const zones = Object.keys(v.startWorld.zones), card = v.card, ev = v.evaluator, q = v.unanswered, r = v.result;
  if (!nonempty(v.goal) || !(card === null || (object(card) && Object.keys(card).length === 2 && nonempty(card.dockId) && nonempty(card.label) &&
        v.startWorld.docks.some(d => d.id === card.dockId))) ||
      !object(ev) || !nonempty(ev.id) || !integer(ev.version) || ev.version < 1 ||
      !facts(v.factsBefore, zones) || !facts(v.factsAfter, zones) ||
      !(q === null || (object(q) && nonempty(q.question) && Array.isArray(q.optionIds) && q.optionIds.every(text))) ||
      !object(r) || typeof r.delivered !== "boolean" || typeof r.asked !== "boolean" ||
      !(r.route === null || r.route === "kept" || r.route === "missed")) return false;
  // Only a turn stopped while the robot waited for a reply leaves a question unanswered.
  if (q !== null && (v.outcome.kind !== "stopped" || v.outcome.by !== "player" || v.reply !== null)) return false;
  if (!validTrace(v)) return false;
  const supplied = v.version === 3 ? v.suppliedExchanges : 0;
  if (!integer(supplied) || supplied > v.transcript.length) return false;
  const asked = v.transcript.length > supplied || q !== null;
  if (!sameFacts(turnFacts(v.factsBefore, v.startWorld, v.frames, v.reply, asked), v.factsAfter) || r.asked !== v.factsAfter.asked) return false;
  // A lesson this build knows is judged only by its own evaluator.
  const lesson = LESSONS.find(l => l.info.id === v.lessonId && l.info.version === v.lessonVersion);
  if (lesson && (lesson.evaluator.id !== ev.id || lesson.evaluator.version !== ev.version)) return false;
  const evaluator = savedEvaluator(ev.id, ev.version, card as Card | null);
  if (!evaluator) return !knownEvaluator(ev.id, ev.version); // an unknown one is kept, shown with an explicit limit
  const e = evaluator.evaluate(v.frames.at(-1)?.world ?? v.startWorld, v.factsAfter);
  return e.delivered === r.delivered && e.route === r.route && e.asked === r.asked && e.met === v.met;
}

function turn(v: unknown): v is TurnRecord {
  if (!base(v)) return false;
  if (v.version === 1) return true;
  return (v.version === 2 || (v.version === TURN_VERSION && validSettings(v.settings))) && evidence(v);
}

// Whether this build can explain a saved turn with its own lesson and evaluator.
export const supportedTurn = (t: TurnRecord): boolean => t.version === 1
  ? t.lessonId === "first-room" && t.lessonVersion === 1
  : LESSONS.some(l => l.info.id === t.lessonId && l.info.version === t.lessonVersion &&
      l.evaluator.id === t.evaluator.id && l.evaluator.version === t.evaluator.version) &&
    savedEvaluator(t.evaluator.id, t.evaluator.version, t.card) !== undefined;

function best(v: unknown): v is Best {
  return object(v) && integer(v.score) && integer(v.turns) && v.turns > 0 && text(v.at) && Number.isFinite(Date.parse(v.at));
}

const decode = (json: string): unknown => { try { return JSON.parse(json); } catch { return null; } };

// Unknown versions are not reinterpreted; the caller shows a notice.
export function parseSessions(json: string | null): Readonly<{ value: Sessions; notice: string | null }> {
  if (json === null) return { value: emptySessions, notice: null };
  const v = decode(json);
  if (!object(v) || !Array.isArray(v.turns))
    return { value: emptySessions, notice: "Saved turns were invalid and were not loaded." };
  if (v.version !== 1 && v.version !== SESSIONS_VERSION)
    return { value: emptySessions, notice: "Saved turns are from an unsupported version and were not loaded." };
  // A version 1 file holds only version 1 turns.
  const turns = v.turns.filter((t): t is TurnRecord => turn(t) && (v.version === SESSIONS_VERSION || t.version === 1)).slice(0, KEEP_TURNS);
  return { value: { version: 2, turns }, notice: turns.length === v.turns.length ? null
    : "Some saved turns were invalid, unsupported or exceeded the history limit and were not loaded." };
}
export function parseProgress(json: string | null): Readonly<{ value: Progress; notice: string | null }> {
  if (json === null) return { value: emptyProgress, notice: null };
  const v = decode(json);
  if (!object(v) || !object(v.best))
    return { value: emptyProgress, notice: "Saved scores were invalid and were not loaded." };
  if (v.version !== PROGRESS_VERSION)
    return { value: emptyProgress, notice: "Saved scores are from an unsupported version and were not loaded." };
  const entries = Object.entries(v.best).filter((entry): entry is [string, Best] => best(entry[1]));
  return { value: { version: 1, best: Object.fromEntries(entries) }, notice: entries.length === Object.keys(v.best).length ? null : "Some saved scores were invalid and were not loaded." };
}

// The record of a finished live turn: only committed frames, with the
// lesson's goal, card, evaluator and the session evidence around the turn.
export type TurnContext = Readonly<{ id: string; sessionId: string; at: string; model: TurnBase["model"]; score: number | null; timings: TurnBase["timings"]; settings?: GenerationSettings; suppliedExchanges?: number }>;
export function evidenceTurn(s: Attempt & Readonly<{ outcome: Outcome }>, lesson: Lesson, c: TurnContext): EvidenceTurn {
  const { info, evaluator } = lesson, e = evaluator.evaluate(s.world, s.facts);
  return {
    version: c.settings ? 3 : 2, ...(c.settings ? { settings: c.settings, suppliedExchanges: c.suppliedExchanges ?? 0 } : {}), id: c.id, sessionId: c.sessionId, lessonId: info.id, lessonVersion: info.version, turn: s.turns, at: c.at, model: c.model,
    protocol: PROTOCOL_VERSION, promptVersion: PROMPT_VERSION, instruction: s.instruction, transcript: s.transcript,
    reply: s.plan?.reply ?? null, outcome: s.outcome, startWorld: s.turnStart, frames: s.plan?.frames.slice(0, s.cursor) ?? [],
    met: e.met, score: e.met ? c.score : null, timings: c.timings,
    goal: info.goal, card: evaluator.card, evaluator: { id: evaluator.id, version: evaluator.version },
    factsBefore: s.turnFacts, factsAfter: s.facts,
    unanswered: s.unanswered ? { question: s.unanswered.question, optionIds: s.unanswered.optionIds } : null,
    result: { delivered: e.delivered, route: e.route, asked: e.asked },
  };
}

export const addTurn = (s: Sessions, t: TurnRecord): Sessions => {
  const turns: TurnRecord[] = [], encoder = new TextEncoder();
  let bytes = encoder.encode(JSON.stringify({ version: 2, turns: [] })).length;
  for (const turn of [t, ...s.turns].slice(0, KEEP_TURNS)) {
    const more = encoder.encode(JSON.stringify(turn)).length + (turns.length ? 1 : 0);
    if (turns.length && bytes + more > 4 * 1024 * 1024) break;
    turns.push(turn); bytes += more;
  }
  return { version: 2, turns };
};

export function recordBest(p: Progress, key: string, score: number, turns: number, at: string): Progress {
  const old = p.best[key];
  return old !== undefined && old.score >= score ? p : { version: 1, best: { ...p.best, [key]: { score, turns, at } } };
}

// Replay re-checks the saved trace against the current rules: the saved plan
// must reproduce the saved frames from the saved start. Otherwise replay is
// unavailable rather than reinterpreted.
export function replayFrames(t: TurnRecord): readonly Frame[] | null {
  if (t.frames.length === 0) return null;
  if (t.reply?.kind !== "plan") return null;
  const rerun = runPlan(t.startWorld, t.reply.actions).frames.slice(0, t.frames.length);
  return JSON.stringify(rerun) === JSON.stringify(t.frames) ? t.frames : null;
}

// Replay playback: index counts frames already shown. It advances only when the
// room reports this replay's current world as shown, so a settle from an
// interrupted animation cannot skip a step.
export type Replay = Readonly<{ record: TurnRecord; frames: readonly Frame[]; index: number }>;
export const replayWorld = (r: Replay): World => r.index === 0 ? r.record.startWorld : r.frames[r.index - 1]?.world ?? r.record.startWorld;
export const replayAdvance = (r: Replay, shown: World): Replay =>
  shown === replayWorld(r) && r.index < r.frames.length ? { ...r, index: r.index + 1 } : r;
export const replayFinished = (r: Replay, shown: World): boolean => r.index === r.frames.length && shown === replayWorld(r);
// Starting/resuming from an already settled frame needs an explicit advance:
// the renderer will not emit another settle event for an unchanged world.
export const playReplay = (r: Replay, shown: World): Replay => r.index === r.frames.length
  ? { ...r, index: 0 } : replayAdvance(r, shown);
// The saved request can be rebuilt only under the prompt and protocol it used.
export const sameRequestContract = (t: TurnRecord): boolean => t.promptVersion === PROMPT_VERSION && t.protocol === PROTOCOL_VERSION;
