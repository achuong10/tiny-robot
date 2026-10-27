import { createAttempt, reduce } from "./attempt.ts";
import type { Attempt } from "./attempt.ts";
import { DECODING } from "../inference/contract.ts";
import { buildRequest } from "../inference/request.ts";
import type { Exchange } from "../inference/request.ts";
import { sameSettings } from "../inference/settings.ts";
import type { CatalogModel, RuntimeInfo } from "../inference/host.ts";
import { observe } from "../lessons/observation.ts";
import { lessonById, savedEvaluator, savedLesson } from "../lessons/registry.ts";
import { sameRequestContract, supportedTurn } from "../storage/records.ts";
import type { EvidenceTurn, TurnRecord } from "../storage/records.ts";

export type ComparisonMode = "prompt" | "model";
export type ComparableTurn = EvidenceTurn & { version: 3; settings: NonNullable<EvidenceTurn["settings"]> };
// A new run uses the current grammar, so only turns decoded with it compare.
export function comparable(t: TurnRecord): t is ComparableTurn {
  return t.version === 3 && t.settings !== undefined && t.settings.decoding === DECODING && sameRequestContract(t) && supportedTurn(t);
}
export function comparisonLesson(t: ComparableTurn) {
  const info = savedLesson(t.lessonId, t.lessonVersion), evaluator = savedEvaluator(t.evaluator.id, t.evaluator.version, t.card);
  if (!info || !evaluator) throw Error("This saved lesson cannot be reconstructed.");
  return { ...lessonById(t.lessonId), info: { ...info, goal: t.goal }, evaluator };
}
export function runMismatch(a: ComparableTurn, mode: ComparisonMode, model: CatalogModel, runtime: RuntimeInfo, runtimeBuild: string): string | null {
  if (runtime.modelId !== model.id) return "The selected model is not ready.";
  if (mode === "model") return model.id === a.model.id ? "Choose a different model." : null;
  return a.model.id !== model.id || a.model.sha256 !== model.sha256 || a.model.backend !== runtime.backend ||
    a.model.runtimeBuild !== runtimeBuild || a.model.multiplier !== model.multiplier || !sameSettings(a.settings, model.settings)
    ? "Prompt comparison needs the original model artifact, backend, runtime and settings." : null;
}

// A comparison is a new attempt from the saved turn's starting snapshot/facts.
// The transcript is supplied explicitly, never invented from private targets.
export function startComparison(a: ComparableTurn, instruction: string, sessionId: string, requestId: string): Attempt {
  const { info } = comparisonLesson(a);
  const initial = createAttempt(a.startWorld, info.zoneDescriptions, sessionId);
  const s = reduce({ ...initial, turns: a.turn - 1, facts: a.factsBefore }, { type: "run", instruction, requestId });
  if (s.phase !== "generating") return s;
  const built = buildRequest({ observation: observe(a.startWorld, info.zoneDescriptions), instruction, transcript: a.transcript });
  return built.ok ? { ...s, transcript: a.transcript } : { ...initial, notice: built.error };
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function pairMismatch(a: ComparableTurn, b: ComparableTurn, mode: ComparisonMode): string | null {
  if (a.lessonId !== b.lessonId || a.lessonVersion !== b.lessonVersion || a.turn !== b.turn || a.goal !== b.goal ||
      !equal(a.evaluator, b.evaluator) || !equal(a.card, b.card) || !equal(a.startWorld, b.startWorld) || !equal(a.factsBefore, b.factsBefore) ||
      a.promptVersion !== b.promptVersion || a.protocol !== b.protocol || a.settings.decoding !== b.settings.decoding || b.suppliedExchanges !== a.transcript.length || !transcriptStartsWith(b.transcript, a.transcript))
    return "The starting room, lesson evidence or supplied context differs.";
  if (mode === "model") return a.instruction !== b.instruction || a.model.id === b.model.id ? "Model comparison requires identical wording and different models." : null;
  return a.model.id !== b.model.id || a.model.sha256 !== b.model.sha256 || a.model.backend !== b.model.backend ||
    a.model.runtimeBuild !== b.model.runtimeBuild || a.model.multiplier !== b.model.multiplier || !sameSettings(a.settings, b.settings)
    ? "Prompt comparison model configuration differs." : null;
}
export const transcriptStartsWith = (full: readonly Exchange[], prefix: readonly Exchange[]): boolean =>
  full.length >= prefix.length && equal(full.slice(0, prefix.length), prefix);
export const extraExchanges = (a: ComparableTurn, b: ComparableTurn): boolean => !equal(a.transcript, b.transcript);
