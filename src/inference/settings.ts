import { DECODING } from "./contract.ts";

// Recorded with each new turn; comparisons never infer old sampling settings.
// Saved turns may name the earlier compact/1 grammar; new turns use DECODING.
const DECODINGS: readonly string[] = ["compact/1", "compact/2", DECODING];
export type GenerationSettings = Readonly<{
  temperature: number; topP: number; topK: number; minP: number;
  contextTokens: number; maxOutputTokens: number; thinking: boolean; decoding: string;
}>;
export function validSettings(v: unknown): v is GenerationSettings {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const s = v as Record<string, unknown>;
  return Object.keys(s).length === 8 && typeof s.temperature === "number" && Number.isFinite(s.temperature) && s.temperature >= 0 && s.temperature <= 2 &&
    typeof s.topP === "number" && s.topP > 0 && s.topP <= 1 && typeof s.minP === "number" && s.minP >= 0 && s.minP <= 1 &&
    Number.isSafeInteger(s.topK) && (s.topK as number) >= 0 && s.contextTokens === 4096 && s.maxOutputTokens === 768 &&
    s.thinking === false && typeof s.decoding === "string" && DECODINGS.includes(s.decoding);
}
export const sameSettings = (a: GenerationSettings, b: GenerationSettings): boolean =>
  (Object.keys(a) as (keyof GenerationSettings)[]).every(k => a[k] === b[k]);
