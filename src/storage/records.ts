import type { Outcome } from "../application/attempt.ts";
import { runPlan } from "../domain/world.ts";
import type { Cell, Frame, World } from "../domain/world.ts";
import { LIMITS, parseReply, PROTOCOL_VERSION } from "../inference/contract.ts";
import type { Reply } from "../inference/contract.ts";
import { PROMPT_VERSION } from "../inference/request.ts";
import type { Exchange } from "../inference/request.ts";
import { observe } from "../lessons/observation.ts";

// Versioned local records. Turns keep what the attempt actually did, so a
// saved turn replays from its starting room without inference.

export const RECORD_VERSION = 1;
export const KEEP_TURNS = 20;

export type TurnRecord = Readonly<{
  version: 1; id: string; sessionId: string; lessonId: string; lessonVersion: number; turn: number; at: string;
  model: Readonly<{ id: string; name: string; sha256: string; backend: string; runtimeBuild: string; multiplier: number }>;
  protocol: string; promptVersion: string; instruction: string; transcript: readonly Exchange[];
  reply: Reply | null; outcome: Outcome; startWorld: World; frames: readonly Frame[];
  met: boolean; score: number | null;
  timings: readonly Readonly<{ ms: number; firstTokenMs: number | null; completionTokens: number | null }>[];
}>;
export type Sessions = Readonly<{ version: 1; turns: readonly TurnRecord[] }>;
export type Best = Readonly<{ score: number; turns: number; at: string }>;
export type Progress = Readonly<{ version: 1; best: Readonly<Record<string, Best>> }>;

export const emptySessions: Sessions = { version: 1, turns: [] };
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
  if (!object(v) || v.size !== 6 || !cell(v.robot, v.size) || !integer(v.energy) || !nullableText(v.held) ||
      !Array.isArray(v.cubes) || !Array.isArray(v.docks) || !Array.isArray(v.walls) || !object(v.zones)) return false;
  const cubes = v.cubes, docks = v.docks, walls = v.walls;
  if (!cubes.every((c): c is World["cubes"][number] => object(c) && nonempty(c.id) && nonempty(c.label) && (c.cell === null || cell(c.cell, 6))) ||
      !docks.every((d): d is World["docks"][number] => object(d) && nonempty(d.id) && nonempty(d.label) && cell(d.cell, 6)) ||
      !walls.every((c): c is Cell => cell(c, 6)) ||
      !Object.entries(v.zones).every(([id, cells]) => nonempty(id) && Array.isArray(cells) && cells.every(c => cell(c, 6)))) return false;
  const ids = [...cubes.map(c => c.id), ...docks.map(d => d.id), ...Object.keys(v.zones)];
  const occupied = [...walls.map(cellKey), ...cubes.flatMap(c => c.cell ? [cellKey(c.cell)] : [])];
  const carried = cubes.filter(c => c.cell === null);
  return unique(ids) && unique(occupied) && !occupied.includes(cellKey(v.robot)) &&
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

function turn(v: unknown): v is TurnRecord {
  if (!object(v) || v.version !== RECORD_VERSION || !nonempty(v.id) || !nonempty(v.sessionId) || !nonempty(v.lessonId) ||
      !integer(v.lessonVersion) || v.lessonVersion < 1 || !integer(v.turn) || v.turn < 1 ||
      !text(v.at) || !Number.isFinite(Date.parse(v.at)) || !nonempty(v.protocol) || !nonempty(v.promptVersion) ||
      !text(v.instruction) || !world(v.startWorld) || !outcome(v.outcome) || typeof v.met !== "boolean" || !nullableNumber(v.score)) return false;
  const m = v.model;
  if (!object(m) || ![m.id, m.name, m.sha256, m.backend, m.runtimeBuild].every(nonempty) || !number(m.multiplier) || m.multiplier === 0) return false;
  if (!Array.isArray(v.transcript) || v.transcript.length > LIMITS.rounds || !v.transcript.every(x =>
    object(x) && text(x.question) && text(x.answer) && Array.isArray(x.optionIds) && x.optionIds.every(text))) return false;
  if (!Array.isArray(v.frames) || v.frames.length > LIMITS.actions * 36 || !v.frames.every(f => object(f) && text(f.description) && world(f.world))) return false;
  if (!Array.isArray(v.timings) || !v.timings.every(t => object(t) && number(t.ms) && nullableNumber(t.firstTokenMs) && nullableNumber(t.completionTokens))) return false;
  return v.reply === null || parseReply(JSON.stringify(v.reply), observe(v.startWorld, {})).ok;
}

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
  if (v.version !== RECORD_VERSION)
    return { value: emptySessions, notice: "Saved turns are from an unsupported version and were not loaded." };
  const turns = v.turns.filter(turn).slice(0, KEEP_TURNS);
  return { value: { version: 1, turns }, notice: turns.length === v.turns.length ? null : "Some saved turns were invalid or exceeded the history limit and were not loaded." };
}
export function parseProgress(json: string | null): Readonly<{ value: Progress; notice: string | null }> {
  if (json === null) return { value: emptyProgress, notice: null };
  const v = decode(json);
  if (!object(v) || !object(v.best))
    return { value: emptyProgress, notice: "Saved scores were invalid and were not loaded." };
  if (v.version !== RECORD_VERSION)
    return { value: emptyProgress, notice: "Saved scores are from an unsupported version and were not loaded." };
  const entries = Object.entries(v.best).filter((entry): entry is [string, Best] => best(entry[1]));
  return { value: { version: 1, best: Object.fromEntries(entries) }, notice: entries.length === Object.keys(v.best).length ? null : "Some saved scores were invalid and were not loaded." };
}

export const addTurn = (s: Sessions, t: TurnRecord): Sessions => ({ version: 1, turns: [t, ...s.turns].slice(0, KEEP_TURNS) });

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
// The saved request can be rebuilt only under the prompt and protocol it used.
export const sameRequestContract = (t: TurnRecord): boolean => t.promptVersion === PROMPT_VERSION && t.protocol === PROTOCOL_VERSION;
