// Developer measurements only. Never part of model-visible data or game scoring.
export type TimedReply = Readonly<{
  status: number; error: string | null; ms: number; firstTokenMs: number | null;
  promptMs: number | null; predictedMs: number | null; completionTokens: number | null;
}>;
export function distribution(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p: number) => sorted.length ? sorted[Math.ceil(p * sorted.length) - 1]! : null;
  return { n: sorted.length, median: rank(.5), p95: rank(.95), max: sorted.at(-1) ?? null };
}
export function profileReplies(replies: readonly TimedReply[]) {
  const ok = replies.filter(r => r.status === 200 && r.error === null);
  const metric = (key: keyof TimedReply) => distribution(ok.flatMap(r => typeof r[key] === "number" ? [r[key] as number] : []));
  return { responses: replies.length, unsuccessful: replies.length - ok.length,
    responseMs: metric("ms"), firstTokenMs: metric("firstTokenMs"), promptMs: metric("promptMs"),
    generationMs: metric("predictedMs"), outputTokens: metric("completionTokens"),
    method: "nearest rank; all HTTP-success replies, including invalid model output; failures retained separately; missing timings excluded, never zero-filled" };
}
export function boundedNumber(raw: string | undefined, name: string, min: number, max: number, integer = false): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!raw.trim() || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value)))
    throw Error(`${name} must be ${integer ? "an integer" : "a number"} from ${min} to ${max}`);
  return value;
}
export function promptCandidate(value: unknown): { version: string; rules: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw Error("Prompt candidate must be an object");
  const p = value as Record<string, unknown>;
  if (Object.keys(p).length !== 2 || typeof p.version !== "string" || !/^[a-z0-9-]{1,60}$/.test(p.version) ||
      typeof p.rules !== "string" || !p.rules.trim() || p.rules.length > 12000)
    throw Error("Prompt candidate needs exactly a version and 1-12000 characters of generic rules");
  return { version: p.version, rules: p.rules };
}
