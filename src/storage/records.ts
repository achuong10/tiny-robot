import type { Outcome } from "../application/attempt.ts";
import { runPlan } from "../domain/world.ts";
import type { Frame, World } from "../domain/world.ts";
import type { Reply } from "../inference/contract.ts";
import type { Exchange } from "../inference/request.ts";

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

// Unknown versions are not reinterpreted; the caller shows a notice.
export function parseSessions(json: string | null): Readonly<{ value: Sessions; notice: string | null }> {
  if (json === null) return { value: emptySessions, notice: null };
  const v: unknown = JSON.parse(json);
  if (!object(v) || v.version !== RECORD_VERSION || !Array.isArray(v.turns))
    return { value: emptySessions, notice: "Saved turns are from an unsupported version and were not loaded." };
  return { value: { version: 1, turns: (v.turns as TurnRecord[]).filter(t => object(t) && t.version === RECORD_VERSION) }, notice: null };
}
export function parseProgress(json: string | null): Readonly<{ value: Progress; notice: string | null }> {
  if (json === null) return { value: emptyProgress, notice: null };
  const v: unknown = JSON.parse(json);
  if (!object(v) || v.version !== RECORD_VERSION || !object(v.best))
    return { value: emptyProgress, notice: "Saved scores are from an unsupported version and were not loaded." };
  return { value: { version: 1, best: v.best as Record<string, Best> }, notice: null };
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
