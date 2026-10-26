import { pairMismatch } from "../application/comparison.ts";
import type { ComparableTurn, ComparisonMode } from "../application/comparison.ts";
import { parseSessions } from "./records.ts";

export type Comparison = Readonly<{ id: string; at: string; mode: ComparisonMode; a: ComparableTurn; b: ComparableTurn }>;
export type Comparisons = Readonly<{ version: 1; pairs: readonly Comparison[] }>;
export const KEEP_PAIRS = 5;
export const emptyComparisons: Comparisons = { version: 1, pairs: [] };
export function parseComparisons(json: string | null): { value: Comparisons; notice: string | null } {
  if (json === null) return { value: emptyComparisons, notice: null };
  let v: unknown;
  try { v = JSON.parse(json); } catch { v = null; }
  if (typeof v !== "object" || v === null || !("version" in v) || v.version !== 1 || !("pairs" in v) || !Array.isArray(v.pairs))
    return { value: emptyComparisons, notice: "Saved comparisons were invalid or unsupported." };
  const pairs: Comparison[] = [];
  for (const p of v.pairs) {
    if (typeof p !== "object" || p === null || typeof p.id !== "string" || !p.id || pairs.some(x => x.id === p.id) ||
        typeof p.at !== "string" || !Number.isFinite(Date.parse(p.at)) || (p.mode !== "prompt" && p.mode !== "model")) continue;
    const turns = parseSessions(JSON.stringify({ version: 2, turns: [p.a, p.b] })).value.turns;
    const [a, b] = turns;
    // Keep older request contracts readable; only a new rerun requires the
    // current prompt. Parsing has already validated settings and trace evidence.
    if (turns.length !== 2 || !a || !b || a.version !== 3 || b.version !== 3 || !a.settings || !b.settings) continue;
    const first = a as ComparableTurn, second = b as ComparableTurn;
    if (pairMismatch(first, second, p.mode)) continue;
    if (pairs.length < KEEP_PAIRS) pairs.push({ id: p.id, at: p.at, mode: p.mode, a: first, b: second });
  }
  return { value: { version: 1, pairs }, notice: pairs.length === v.pairs.length ? null : "Some comparisons were invalid or exceeded the five-pair limit." };
}
export function addComparison(s: Comparisons, p: Comparison): Comparisons {
  if (pairMismatch(p.a, p.b, p.mode)) throw Error("Comparison conditions do not match.");
  const existing = s.pairs.find(x => x.id === p.id);
  if (existing) {
    if (JSON.stringify(existing) === JSON.stringify(p)) return s;
    throw Error("A different comparison already has this identity.");
  }
  if (s.pairs.length >= KEEP_PAIRS) throw Error("Five comparisons are saved. Remove one before saving another.");
  const next: Comparisons = { version: 1, pairs: [p, ...s.pairs] };
  if (new TextEncoder().encode(JSON.stringify(next)).length > 4 * 1024 * 1024) throw Error("Comparison storage is full. Remove a saved pair first.");
  return next;
}
