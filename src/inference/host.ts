import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Message, ModelRequest } from "./request.ts";
import type { GenerationSettings } from "./settings.ts";

// Typed adapter over the native host's narrow commands (src-tauri/src/lib.rs).
// The frontend passes catalog IDs and validated requests, never paths or URLs.

export type CatalogModel = Readonly<{
  id: string; name: string; tier: string; url: string; bytes: number; sha256: string; file: string;
  source: string; license: string; licenseUrl: string; multiplier: number; note: string; settings: GenerationSettings;
}>;
export type RuntimeInfo = Readonly<{ modelId: string; sessionId: string; backend: string; loadMs: number; fallbackReason: string | null }>;
export type HostState = Readonly<{ catalog: readonly CatalogModel[]; installed: readonly string[]; runtime: RuntimeInfo | null; runtimeBuild: string }>;
export type Progress = Readonly<{ id: string; received: number; total: number; stage: "downloading" | "verifying" }>;
export type Generation = Readonly<{
  status: "ok" | "cancelled" | "timeout" | "error"; content: string; error: string | null;
  ms: number; firstTokenMs: number | null; promptTokens: number | null; completionTokens: number | null;
}>;
export type StoreRead = Readonly<{ json: string | null; notice: string | null }>;

export const isNative = (): boolean => isTauri();

const message = (e: unknown): string => typeof e === "string" ? e : e instanceof Error ? e.message : String(e);
const call = async <T>(command: string, args?: Record<string, unknown>): Promise<T> => {
  try { return await invoke<T>(command, args); } catch (e) { throw new Error(message(e)); }
};

export const host = {
  state: () => call<HostState>("host_state"),
  download: (id: string, operationId: string = crypto.randomUUID()) => call<void>("download_model", { id, operationId }),
  cancelDownload: (operationId: string) => call<void>("cancel_download", { operationId }),
  cancelLoad: (operationId: string) => call<void>("cancel_load", { operationId }),
  remove: (id: string) => call<void>("remove_model", { id }),
  openModelLicense: (id: string) => call<void>("open_model_license", { id }),
  load: (id: string, operationId: string = crypto.randomUUID()) => call<RuntimeInfo>("load_model", { id, operationId }),
  unload: () => call<void>("unload_model"),
  generate: (sessionId: string, request: ModelRequest, maxOutputTokens = request.maxOutputTokens, requestId: string = crypto.randomUUID()) =>
    call<Generation>("generate", { request: { requestId, sessionId, messages: request.messages satisfies readonly Message[], grammar: request.grammar, maxOutputTokens } }),
  cancelGeneration: (requestId: string) => call<void>("cancel_generation", { requestId }),
  readStore: (name: "progress" | "sessions" | "settings" | "comparisons") => call<StoreRead>("read_store", { name }),
  writeStore: (name: "progress" | "sessions" | "settings" | "comparisons", json: string) => call<void>("write_store", { name, json }),
  onProgress: (handler: (p: Progress) => void) => listen<Progress>("download-progress", e => handler(e.payload)),
};
