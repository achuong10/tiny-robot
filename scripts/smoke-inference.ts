// P1 real-model smoke run. Explicit developer command: launches only the
// pinned local llama.cpp server against pinned local weights, on loopback with
// a per-run credential and a stripped environment. Every reply goes through
// the same attempt reducer and parser the game uses. Results are development
// observations, not qualification. Usage:
//   npm run smoke:inference -- [--config light-cpu,balanced-cpu,balanced-vulkan] [--repeats 3] [--set p1|p4]
// --set p4 runs the declared lesson 2 and 3 development cases (scripts/p4-dev-cases.ts).
// --set p5 adds strict inability, natural ambiguity and continuation development cases.
// --set advanced exercises levels 4–6 with context, paired deliveries and combined constraints.
// --profile skips security/cancel/restart probes; --cases selects a labeled subset.
// --threads N --threads-batch N --temperature N --prompt-file <JSON> are labeled
// developer experiments, never shipped settings or qualification evidence.
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { cpus, freemem, platform, release, totalmem } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { PROTOCOL_VERSION } from "../src/inference/contract.ts";
import { PROMPT_VERSION } from "../src/inference/request.ts";
import type { ModelRequest } from "../src/inference/request.ts";
import { createFirstRoom, firstRoom } from "../src/lessons/first-room.ts";
import { artifacts, RUNTIME_BUILD } from "./artifacts.ts";
import { devCases as p1Cases } from "./p1-dev-cases.ts";
import type { DevCase, ReplyKind } from "./p1-dev-cases.ts";
import { p4DevCases } from "./p4-dev-cases.ts";
import { p5DevCases } from "./p5-dev-cases.ts";
import { qwenDevCases } from "./qwen-dev-cases.ts";
import { advancedDevCases } from "./advanced-dev-cases.ts";
import { curriculumDevCases } from "./curriculum-dev-cases.ts";
import { curriculumCoachedCases } from "./curriculum-coached-cases.ts";
import { mechanicsDevCases } from "./mechanics-dev-cases.ts";
import { puzzleDevCases } from "./puzzle-dev-cases.ts";
import { boundedNumber, profileReplies, promptCandidate } from "./inference-profile.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const now = () => performance.now();

const SET = arg("set") ?? "p1";
if (!["p1", "p4", "p5", "qwen", "advanced", "curriculum", "curriculum-coached", "mechanics", "puzzles"].includes(SET)) throw Error("Unknown --set; use p1, p4, p5, qwen, advanced, curriculum, curriculum-coached, mechanics or puzzles");
const allCases = SET === "puzzles" ? puzzleDevCases : SET === "mechanics" ? mechanicsDevCases : SET === "curriculum-coached" ? curriculumCoachedCases : SET === "curriculum" ? curriculumDevCases : SET === "advanced" ? advancedDevCases : SET === "qwen" ? qwenDevCases : SET === "p5" ? p5DevCases : SET === "p4" ? p4DevCases : p1Cases;
const caseIds = arg("cases")?.split(",");
if (caseIds?.some(id => !allCases.some(c => c.id === id))) throw Error("Unknown --cases ID");
const devCases: readonly DevCase[] = caseIds ? allCases.filter(c => caseIds.includes(c.id)) : allCases;
const PROFILE = process.argv.includes("--profile");
const THREADS = boundedNumber(arg("threads"), "threads", 1, 128, true);
const BATCH_THREADS = boundedNumber(arg("threads-batch"), "threads-batch", 1, 128, true);
const TEMPERATURE = boundedNumber(arg("temperature"), "temperature", 0, 2);
const promptFile = arg("prompt-file");
const promptExperiment = promptFile ? promptCandidate(JSON.parse(readFileSync(promptFile, "utf8"))) : undefined;

// --mode on|low is a labeled experiment outside the planned bounded
// configuration: model thinking with a capped reasoning budget on top of the
// reply cap. "low" is Granite's low-effort thinking.
type Mode = "off" | "on" | "low";
const MODE: Mode = ((m: string) => m === "on" || m === "low" ? m : "off")(arg("mode") ?? "off");
const REASONING_BUDGET = 1024;

// Default decoding is the shipped compact grammar. --decode schema is a labeled
// comparison that sends the JSON Schema instead, which allows indentation.
type Decode = "schema" | "compact";
const DECODE: Decode = arg("decode") === "schema" ? "schema" : "compact";

// Each family uses its model card's recommended sampling and its chat
// template's own thinking switch; both are recorded with every result.
type Family = Readonly<{ name: string; modes: readonly Mode[];
  sampling: (mode: Mode) => Readonly<Record<string, number>>; kwargs: (mode: Mode) => Readonly<Record<string, boolean>> }>;
const qwen3: Family = { name: "Qwen3", modes: ["off", "on"],
  sampling: m => m === "off" ? { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0 } : { temperature: 0.6, top_p: 0.95, top_k: 20, min_p: 0 },
  kwargs: m => ({ enable_thinking: m !== "off" }) };
const gemma4: Family = { name: "Gemma 4", modes: ["off", "on"],
  sampling: () => ({ temperature: 1.0, top_p: 0.95, top_k: 64, min_p: 0.05 }), kwargs: m => ({ enable_thinking: m !== "off" }) };
// Granite 4.2 thinks by default, so off must be explicit.
const granite42: Family = { name: "Granite 4.2", modes: ["off", "on", "low"],
  sampling: () => ({ temperature: 1.0, top_p: 0.95 }), kwargs: m => ({ enable_thinking: m !== "off", low_effort: m === "low" }) };
const ministral3: Family = { name: "Ministral 3", modes: ["off"], sampling: () => ({ temperature: 0.1 }), kwargs: () => ({}) };

type Config = Readonly<{ id: string; tier: string; model: string; family: Family; runtime: string; extra: readonly string[] }>;
const cpu = (id: string, tier: string, model: string, family: Family): Config =>
  ({ id, tier, model, family, runtime: "llama-win-cpu-x64", extra: ["-ngl", "0"] });
const vulkan = (id: string, tier: string, model: string, family: Family): Config =>
  ({ id, tier, model, family, runtime: "llama-win-vulkan-x64", extra: ["-ngl", "999", "-dev", "Vulkan0"] });
const configs: readonly Config[] = [
  cpu("light-cpu", "Light", "qwen3-1.7b-q8_0", qwen3),
  cpu("balanced-cpu", "Balanced", "qwen3-4b-q4_k_m", qwen3),
  vulkan("balanced-vulkan", "Balanced", "qwen3-4b-q4_k_m", qwen3),
  cpu("gemma4-e2b-cpu", "Light candidate", "gemma-4-e2b-it-qat-q4_0", gemma4),
  vulkan("gemma4-e2b-vulkan", "Light candidate", "gemma-4-e2b-it-qat-q4_0", gemma4),
  cpu("gemma4-e4b-cpu", "Balanced candidate", "gemma-4-e4b-it-qat-q4_0", gemma4),
  vulkan("gemma4-e4b-vulkan", "Balanced candidate", "gemma-4-e4b-it-qat-q4_0", gemma4),
  cpu("granite-3b-cpu", "Balanced candidate", "granite-4.2-3b-q4_k_m", granite42),
  vulkan("granite-3b-vulkan", "Balanced candidate", "granite-4.2-3b-q4_k_m", granite42),
  cpu("ministral-3b-cpu", "Balanced candidate", "ministral-3-3b-instruct-q4_k_m", ministral3),
  vulkan("ministral-3b-vulkan", "Balanced candidate", "ministral-3-3b-instruct-q4_k_m", ministral3),
];
const CONTEXT = 4096, TIMEOUT_MS = 60_000, CANCEL_GRACE_MS = 3_000;

const artifact = (id: string) => {
  const a = artifacts.find(x => x.id === id);
  if (!a) throw new Error(`unknown artifact ${id}`);
  return a;
};

const freePort = () => new Promise<number>((resolve, reject) => {
  const s = createServer(); s.once("error", reject);
  s.listen(0, "127.0.0.1", () => { const a = s.address(); s.close(() => resolve(typeof a === "object" && a ? a.port : 0)); });
});
const portOpen = (port: number) => new Promise<boolean>(resolve => {
  const c = createConnection({ host: "127.0.0.1", port }); c.once("connect", () => { c.destroy(); resolve(true); }); c.once("error", () => resolve(false));
});

type Server = { config: Config; child: ChildProcess; port: number; key: string; base: string; log: string[]; exit: number | null; loadMs: number };
const activeServers = new Set<Server>();
let checkpoint = () => {};

// Only these variables reach the runtime: no inherited LLAMA_ARG_* or HF_*
// settings can enable tools, agents, downloads or other surfaces.
function runtimeEnv(key: string): NodeJS.ProcessEnv {
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  return { SystemRoot: systemRoot, WINDIR: systemRoot, TEMP: process.env.TEMP ?? "", TMP: process.env.TMP ?? "",
    PATH: join(systemRoot, "System32"), LLAMA_API_KEY: key };
}

// Off needs a zero budget too: Gemma 4 otherwise opens a hidden thought
// channel before schema-constrained JSON even with enable_thinking false.
// Granite's template instead fails with a zero budget ("Unexpected empty
// grammar stack" on b11669) and does not think when enable_thinking is false.
const runtimeFlags = (config: Config) => MODE !== "off" ? ["--reasoning", "on", "--reasoning-budget", String(REASONING_BUDGET)]
  : config.family === granite42 ? ["--reasoning", "off"] : ["--reasoning", "off", "--reasoning-budget", "0"];
const threadFlags = [...(THREADS === undefined ? [] : ["--threads", String(THREADS)]),
  ...(BATCH_THREADS === undefined ? [] : ["--threads-batch", String(BATCH_THREADS)])];
const sampling = (config: Config) => ({ ...config.family.sampling(MODE), ...(TEMPERATURE === undefined ? {} : { temperature: TEMPERATURE }) });

async function launch(config: Config, port: number): Promise<Server> {
  const key = randomBytes(32).toString("hex");
  const binary = join(root, artifact(config.runtime).path, "llama-server.exe");
  const args = ["-m", join(root, artifact(config.model).path), "--host", "127.0.0.1", "--port", String(port),
    "-c", String(CONTEXT), "-np", "1", "--no-webui", "--offline", "--timeout", "120", ...config.extra,
    ...runtimeFlags(config), ...threadFlags];
  const child = spawn(binary, args, { env: runtimeEnv(key), stdio: ["ignore", "pipe", "pipe"], windowsHide: true, shell: false });
  const server: Server = { config, child, port, key, base: `http://127.0.0.1:${port}`, log: [], exit: null, loadMs: 0 };
  activeServers.add(server);
  const collect = (chunk: Buffer) => { server.log.push(...chunk.toString("utf8").split(/\r?\n/).filter(Boolean)); if (server.log.length > 2000) server.log.splice(0, server.log.length - 2000); };
  child.stdout?.on("data", collect); child.stderr?.on("data", collect);
  child.on("exit", code => { server.exit = code ?? -1; });
  const started = now();
  while (now() - started < 180_000) {
    if (server.exit !== null) break;
    try { if ((await fetch(`${server.base}/health`, { signal: AbortSignal.timeout(1000) })).status === 200) { server.loadMs = now() - started; return server; } } catch { /* still starting */ }
    await sleep(100);
  }
  await stop(server);
  throw Object.assign(new Error(`server did not become healthy (exit ${server.exit})`), { log: server.log.slice(-30) });
}

async function stop(server: Server): Promise<{ exited: boolean; portClosed: boolean; ms: number }> {
  const started = now();
  if (server.exit === null) {
    const exited = new Promise<void>(resolve => server.child.once("exit", () => resolve()));
    server.child.kill();
    await Promise.race([exited, sleep(10_000)]);
  }
  const result = { exited: server.exit !== null, portClosed: !(await portOpen(server.port)), ms: Math.round(now() - started) };
  if (result.exited) activeServers.delete(server);
  return result;
}

const peakWorkingSetMiB = (pid: number | undefined): number | "unmeasured" => {
  if (platform() !== "win32" || pid === undefined) return "unmeasured";
  const r = spawnSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Process -Id ${pid}).PeakWorkingSet64`], { encoding: "utf8" });
  const bytes = Number(r.stdout.trim());
  return Number.isFinite(bytes) && bytes > 0 ? Math.round(bytes / 2 ** 20) : "unmeasured";
};

// Whole-GPU memory in use; other processes can change it, so a delta is approximate.
const gpuUsedMiB = (): number | null => {
  const r = spawnSync("nvidia-smi", ["--query-gpu=memory.used", "--format=csv,noheader,nounits"], { encoding: "utf8" });
  const n = Number((r.stdout ?? "").trim().split(/\r?\n/)[0]);
  return r.status === 0 && Number.isFinite(n) ? n : null;
};
const gpuName = (): string => {
  const r = spawnSync("nvidia-smi", ["--query-gpu=name,driver_version", "--format=csv,noheader"], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "unmeasured";
};

type Response = {
  status: number; ms: number; firstTokenMs: number | null; content: string; finish: string | null; reasoningChars: number;
  promptTokens: number | null; completionTokens: number | null; promptMs: number | null; predictedMs: number | null; error: string | null;
};
type Chunk = {
  choices?: { delta?: { content?: string | null; reasoning_content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number }; timings?: { prompt_ms?: number; predicted_ms?: number };
  error?: { message?: string };
};

// Streaming transport. Measured on this build: aborting a streamed request
// frees the slot within ~100 ms, while aborting a non-streamed request leaves
// generation running to max_tokens. Stop and timeout therefore rely on this.
async function complete(server: Server, request: ModelRequest, seed: number, signal?: AbortSignal, decode: Decode = DECODE): Promise<Response> {
  const started = now();
  const body = {
    messages: promptExperiment ? request.messages.map((m, i) => i === 0 && m.role === "system" ? { ...m, content: promptExperiment.rules } : m) : request.messages,
    max_tokens: request.maxOutputTokens + (MODE === "off" ? 0 : REASONING_BUDGET), seed, stream: true,
    stream_options: { include_usage: true }, ...sampling(server.config),
    ...(decode === "compact" ? { grammar: request.grammar }
      : { response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema: request.schema } } }),
    chat_template_kwargs: server.config.family.kwargs(MODE),
  };
  const result: Response = { status: 0, ms: 0, firstTokenMs: null, content: "", finish: null, reasoningChars: 0,
    promptTokens: null, completionTokens: null, promptMs: null, predictedMs: null, error: null };
  try {
    const r = await fetch(`${server.base}/v1/chat/completions`, { method: "POST", signal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
      headers: { "content-type": "application/json", authorization: `Bearer ${server.key}` }, body: JSON.stringify(body) });
    result.status = r.status;
    if (!r.ok || !r.body) { result.error = (await r.text()).slice(0, 300); return result; }
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const bytes of r.body) {
      buffer += decoder.decode(bytes, { stream: true });
      let end: number;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const event = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        for (const line of event.split("\n")) {
          if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
          const chunk = JSON.parse(line.slice(6)) as Chunk;
          const choice = chunk.choices?.[0];
          if (choice?.delta?.content) { result.firstTokenMs ??= Math.round(now() - started); result.content += choice.delta.content; }
          result.reasoningChars += choice?.delta?.reasoning_content?.length ?? 0;
          if (choice?.finish_reason) result.finish = choice.finish_reason;
          if (chunk.usage) { result.promptTokens = chunk.usage.prompt_tokens ?? null; result.completionTokens = chunk.usage.completion_tokens ?? null; }
          if (chunk.timings) { result.promptMs = chunk.timings.prompt_ms ?? null; result.predictedMs = chunk.timings.predicted_ms ?? null; }
          if (chunk.error) result.error = chunk.error.message ?? "stream error";
        }
      }
    }
  } catch (error) {
    result.status = 0;
    result.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  }
  result.ms = Math.round(now() - started);
  return result;
}

const kindOf = (s: Attempt): ReplyKind =>
  s.phase === "clarifying" || s.outcome?.kind === "clarification_limit" ? "clarify"
    : s.outcome?.kind === "cannot_complete" ? "cannot_complete"
    : s.outcome?.kind === "runtime_error" || s.outcome?.kind === "stopped" ? "error"
    : s.plan !== null ? "plan" : "invalid";

// One attempt through the real reducer, in the case's lesson: run each turn,
// answer questions only when asked with the case's scripted reply, execute
// any plan, then score privately with the lesson's evaluator.
async function attempt(server: Server, sessionId: string, devCase: DevCase, seed: number) {
  const lesson = devCase.lesson ?? firstRoom;
  let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, sessionId);
  let n = 0;
  const replies: ReplyKind[] = [], responses: (Response & { turn: number; reply: ReplyKind; hiddenTokens: number | null; question?: string })[] = [];
  const instructions = [devCase.instruction, ...(devCase.followUps ?? [])], perTurn: unknown[] = [], turnChecks: boolean[] = [];
  for (const [index, instruction] of instructions.entries()) {
    s = reduce(s, { type: "run", instruction, requestId: `req-${seed}-${n++}` });
    if (index === 0 && devCase.authoredQuestion && s.pending) {
      s = reduce(s, { type: "reply", ticket: s.pending, raw: JSON.stringify({ kind: "clarify", ...devCase.authoredQuestion }) });
      replies.push("authored-clarify");
      s = reduce(s, { type: "answer", text: devCase.answer, requestId: `req-${seed}-${n++}` });
    }
    for (let pending = pendingRequest(s); pending; pending = pendingRequest(s)) {
      const response = await complete(server, pending.request, seed);
      // Tokens generated but not delivered as content (e.g. stripped reasoning).
      const contentTokens = response.content ? await fetch(`${server.base}/tokenize`, { method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${server.key}` }, body: JSON.stringify({ content: response.content }) })
        .then(r => r.json()).then(j => (j as { tokens?: unknown[] }).tokens?.length ?? null).catch(() => null) : null;
      const hiddenTokens = response.completionTokens !== null && contentTokens !== null ? response.completionTokens - contentTokens : null;
      // A runtime error inside a 200 stream is a failure, not model output.
      s = response.status === 200 && response.error === null
        ? reduce(s, { type: "reply", ticket: pending.ticket, raw: response.content })
        : response.error?.startsWith("TimeoutError") ? reduce(s, { type: "timeout", ticket: pending.ticket })
        : reduce(s, { type: "failure", ticket: pending.ticket, message: response.error ?? `HTTP ${response.status}` });
      const reply = kindOf(s);
      replies.push(reply);
      responses.push({ ...response, turn: index + 1, reply, hiddenTokens, ...(s.question ? { question: s.question.question } : {}) });
      if (s.phase === "clarifying" && s.question) {
        if (devCase.acceptQuestion && !devCase.acceptQuestion(s.question.question, s.question.optionIds)) break;
        s = reduce(s, { type: "answer", text: devCase.answer, requestId: `req-${seed}-${n++}` });
      }
    }
    while (s.phase === "executing") s = reduce(s, { type: "advance" });
    if (devCase.checkTurn) turnChecks.push(devCase.checkTurn(s, index));
    perTurn.push({ turn: index + 1, instruction, outcome: s.outcome, transcript: s.transcript,
      interpretation: s.plan?.reply.interpretation ?? null, actions: s.plan?.reply.actions ?? null, executedFrames: s.cursor });
    if (devCase.stopWhenMet && lesson.evaluator.evaluate(s.world, s.facts).met) break;
  }
  return { caseId: devCase.id, lesson: lesson.info.id, seed, replies, outcome: s.outcome, transcript: s.transcript,
    interpretation: s.plan?.reply.interpretation ?? null, actions: s.plan?.reply.actions ?? null,
    executedFrames: s.cursor, facts: s.facts, evaluation: lesson.evaluator.evaluate(s.world, s.facts), turns: perTurn,
    score: turnChecks.some(pass => !pass) ? { pass: false, note: "An intermediate turn did not meet its declared requirement." } : devCase.score(s, replies), responses };
}

async function cancelProbe(server: Server) {
  // A long-running request through the game transport (free-text string
  // schema so it runs long), aborted mid-generation. The probe measures when
  // the runtime slot is actually free, not merely when the client gave up.
  const controller = new AbortController();
  const request: ModelRequest = { protocol: PROTOCOL_VERSION, promptVersion: "cancel-probe", maxOutputTokens: 768,
    messages: [{ role: "user", content: "Count from 1 to 2000, separated by commas." }], schema: { type: "string" },
    grammar: String.raw`root ::= "\"" [0-9, ]* "\""` };
  const busy = async () => {
    const slots = await fetch(`${server.base}/slots`, { headers: { authorization: `Bearer ${server.key}` } }).then(r => r.json()).catch(() => null) as { is_processing?: boolean }[] | null;
    return Array.isArray(slots) ? slots.some(slot => slot.is_processing === true) : null;
  };
  const pending = complete(server, request, 7, controller.signal);
  await sleep(600);
  const busyBeforeAbort = await busy();
  const abortedAt = now();
  controller.abort();
  await pending;
  let idleMs: number | null = null;
  while (now() - abortedAt < CANCEL_GRACE_MS) {
    if ((await busy()) === false) { idleMs = Math.round(now() - abortedAt); break; }
    await sleep(25);
  }
  return { busyBeforeAbort, abortedAfterMs: 600, idleAfterAbortMs: idleMs, withinGrace: idleMs !== null, graceMs: CANCEL_GRACE_MS };
}

async function securityProbe(server: Server) {
  const status = (path: string, init: RequestInit = {}) => fetch(`${server.base}${path}`, init).then(r => r.status).catch(() => 0);
  const post = (key: string | null) => ({ method: "POST", headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ messages: [{ role: "user", content: "hi" }], max_tokens: 1 }) });
  const auth = { headers: { authorization: `Bearer ${server.key}` } };
  return {
    chatWithoutKey: await status("/v1/chat/completions", post(null)),
    chatWithWrongKey: await status("/v1/chat/completions", post("wrong")),
    slotsWithoutKey: await status("/slots"),
    webUiRoot: await status("/", auth),
    toolsEndpoint: await status("/tools", auth),
    propsPost: await status("/props", { method: "POST", headers: { ...auth.headers, "content-type": "application/json" }, body: "{}" }),
    credentialInLog: server.log.some(line => line.includes(server.key)),
  };
}

const logFacts = (log: readonly string[]) => log.filter(l => /n_threads|n_ctx_slot|buffer size|offloaded|using device/i.test(l))
  .map(l => l.replace(/\x1b\[[0-9;]*m/g, "")).slice(0, 30);

function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? null; // nearest rank
}

async function main() {
  if (platform() !== "win32") throw new Error("Only Windows x64 runtimes are pinned for P1. Other platforms remain untested.");
  const selected = (arg("config")?.split(",") ?? configs.map(c => c.id)).map(id => {
    const c = configs.find(x => x.id === id); if (!c) throw new Error(`unknown config ${id}`); return c;
  }).filter(c => c.family.modes.includes(MODE) || (console.log(`skip ${c.id}: ${c.family.name} has no ${MODE} mode`), false));
  const repeats = boundedNumber(arg("repeats") ?? "3", "repeats", 1, 100, true)!;
  for (const c of selected) for (const id of [c.model, c.runtime]) {
    const a = artifact(id), path = a.kind === "model" ? join(root, a.path) : join(root, a.path, "llama-server.exe");
    if (!existsSync(path) || (a.kind === "model" && statSync(path).size !== a.bytes)) throw new Error(`${id} missing; run npm run fetch:artifacts`);
  }
  const t0 = now(); await sleep(200);
  const report: Record<string, unknown> = {
    kind: `${SET}-smoke (development observation, not qualification)`, date: new Date().toISOString(),
    commit: spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim(),
    dirtyWorkingTree: spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).stdout.trim().length > 0,
    sourceHashes: Object.fromEntries(["src/inference/request.ts", "src/inference/contract.ts", "src/lessons/observation.ts", "src-tauri/src/catalog.rs", "src-tauri/src/runtime.rs",
      "scripts/smoke-inference.ts", "scripts/p1-dev-cases.ts", "scripts/p4-dev-cases.ts", "scripts/p5-dev-cases.ts", "scripts/qwen-dev-cases.ts", "scripts/qualification-cases-v2.ts", "scripts/qualification-cases-v3.ts", "scripts/inference-profile.ts",
      ...(SET === "mechanics" ? ["scripts/mechanics-dev-cases.ts", "scripts/mechanics-fixtures.ts", "src/lessons/mechanics.ts", "src/lessons/curriculum.ts"] : []),
      ...(SET === "puzzles" ? ["scripts/puzzle-dev-cases.ts", "scripts/puzzle-fixtures.ts", "src/lessons/puzzles.ts", "src/lessons/puzzle-catalog.ts", "src/lessons/puzzle-layouts.ts", "src/lessons/puzzle-tuning.ts", "src/lessons/mechanics.ts"] : []),
      ...(SET.startsWith("curriculum") ? ["scripts/curriculum-dev-cases.ts", "scripts/curriculum-coached-cases.ts", "src/lessons/curriculum.ts"] : []),
      ...(["advanced", "curriculum", "curriculum-coached", "mechanics", "puzzles"].includes(SET) ? ["scripts/advanced-dev-cases.ts", "src/lessons/advanced.ts", "src/lessons/lesson.ts", "src/lessons/registry.ts",
        "src/domain/world.ts", "src/application/attempt.ts", "src/application/facts.ts"] : [])]
      .map(path => [path, createHash("sha256").update(readFileSync(join(root, path))).digest("hex")])),
    protocol: PROTOCOL_VERSION, prompt: promptExperiment?.version ?? PROMPT_VERSION, runtimeBuild: RUNTIME_BUILD, context: CONTEXT, mode: MODE,
    experiment: { profileOnly: PROFILE, threads: THREADS ?? "runtime default", batchThreads: BATCH_THREADS ?? "runtime default",
      temperature: TEMPERATURE ?? "family default", prompt: promptExperiment ?? "production", selectedCases: caseIds ?? "all" },
    decode: DECODE === "compact" ? "compact GBNF grammar (shipped)" : { comparison: "response_format json_schema, allows indentation" },
    thinking: MODE === "off" ? false : { experiment: "thinking mode, outside the planned bounded configuration", reasoningBudget: REASONING_BUDGET },
    timeoutMs: TIMEOUT_MS, repeats, timerCheck: { requestedMs: 200, measuredMs: Math.round(now() - t0) },
    machine: { os: `${platform()} ${release()}`, cpu: cpus()[0]?.model, logicalCpus: cpus().length,
      totalRamGiB: +(totalmem() / 2 ** 30).toFixed(1), freeRamGiBAtStart: +(freemem() / 2 ** 30).toFixed(1), powerMode: "unmeasured" },
    caseSet: `scripts/${SET}-dev-cases.ts`,
    cases: devCases.map(c => ({ id: c.id, lesson: (c.lesson ?? firstRoom).info.id, instruction: c.instruction, followUps: c.followUps ?? [],
      scriptedAnswer: c.answer, expectation: c.expectation, ...(c.authoredQuestion ? { authoredQuestion: c.authoredQuestion } : {}) })),
    configs: [] as unknown[],
  };
  const results = report.configs as unknown[];
  mkdirSync(join(root, "output"), { recursive: true });
  const file = join(root, "output", `${SET}-smoke-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2), { flag: "wx" });
  checkpoint = () => writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`report (checkpointed after each attempt): ${file}`);
  for (const config of selected) {
    console.log(`\n== ${config.id} (${config.tier}, ${config.family.name}, mode ${MODE}): ${artifact(config.model).path} on ${config.runtime}`);
    const usesGpu = config.extra.includes("-dev");
    const gpuBefore = usesGpu ? gpuUsedMiB() : null;
    const server = await launch(config, await freePort());
    const gpuAfterLoad = usesGpu ? gpuUsedMiB() : null;
    console.log(`loaded in ${Math.round(server.loadMs)} ms on port ${server.port}`);
    const security = PROFILE ? "not run: profile only" : await securityProbe(server);
    console.log("security", JSON.stringify(security));
    const attempts: Awaited<ReturnType<typeof attempt>>[] = [];
    const configReport = { config: config.id, attempts };
    results.push(configReport);
    for (const devCase of devCases) for (let r = 1; r <= repeats; r++) {
      const result = await attempt(server, `${config.id}-session-1`, devCase, r);
      attempts.push(result);
      checkpoint();
      const ms = result.responses.map(x => x.ms).join("+");
      console.log(`${devCase.id} #${r}: ${String(result.score.pass).padEnd(6)} ${result.replies.join(" > ").padEnd(28)} ${ms} ms  ${result.score.note}`);
      for (const x of result.responses) if (x.question) console.log(`    asked: ${x.question}`);
      if (result.score.pass !== true) for (const x of result.responses) console.log(`    ${x.content.slice(0, 260)}`);
    }
    const cancel = PROFILE ? "not run: profile only" : await cancelProbe(server);
    console.log("cancel", JSON.stringify(cancel));
    const peakMiB = peakWorkingSetMiB(server.child.pid);
    const gpuAfterRuns = usesGpu ? gpuUsedMiB() : null;
    const gpu = usesGpu ? { device: gpuName(), beforeMiB: gpuBefore, afterLoadMiB: gpuAfterLoad, afterRunsMiB: gpuAfterRuns,
      method: "whole-GPU memory.used via nvidia-smi; approximate, other processes share the GPU" } : "not used";
    const facts = logFacts(server.log);
    const stopped = await stop(server);
    // Restart: a fresh process on a new port, healthy, and able to deliver.
    const restarted = PROFILE ? null : await launch(config, await freePort());
    const afterRestart = restarted ? await attempt(restarted, `${config.id}-session-2`, devCases[0]!, 101) : null;
    const restartStop = restarted ? await stop(restarted) : null;
    let portConflict: unknown = "not run for this config";
    if (!PROFILE && config.id === selected[0]?.id) {
      const blocker = createServer(); const port = await freePort();
      await new Promise<void>(resolve => blocker.listen(port, "127.0.0.1", () => resolve()));
      try { await launch(config, port); portConflict = "UNEXPECTED: server started on an occupied port"; }
      catch (error) { portConflict = { refused: true, message: (error as Error).message }; }
      blocker.close();
      console.log("port conflict", JSON.stringify(portConflict));
    }
    // Labeled fixture: a truncated copy of a real reply through the same reducer.
    const real = attempts.find(a => a.responses[0]?.status === 200)?.responses[0]?.content ?? "{}";
    let fixture = reduce(createAttempt(createFirstRoom(), {}, "fixture"), { type: "run", instruction: "Put Red cube A on Dock 1.", requestId: "fx" });
    fixture = reduce(fixture, { type: "reply", ticket: fixture.pending!, raw: real.slice(0, Math.floor(real.length / 2)) });
    const responses = attempts.flatMap(a => a.responses);
    const ok = responses.filter(r => r.status === 200 && r.error === null), times = ok.map(r => r.ms);
    Object.assign(configReport, {
      config: config.id, tier: config.tier, family: config.family.name, sampling: sampling(config),
      templateKwargs: config.family.kwargs(MODE), model: artifact(config.model).source, modelFile: artifact(config.model).path,
      modelSha256: artifact(config.model).sha256, runtime: artifact(config.runtime).id, args: [...config.extra, ...runtimeFlags(config), ...threadFlags],
      loadMs: Math.round(server.loadMs), reloadMs: restarted ? Math.round(restarted.loadMs) : null, security, cancel, peakWorkingSetMiB: peakMiB, gpu,
      runtimeLog: facts, stop: stopped, restart: afterRestart ? { exitedBeforeRestart: stopped.exited, portClosed: stopped.portClosed, clearCaseAfterRestart: afterRestart.score, stop: restartStop } : "not run: profile only",
      portConflict, invalidOutputFixture: { label: "fixture, not model output", outcome: fixture.outcome, worldUnchanged: fixture.world === fixture.initial },
      summary: {
        attempts: attempts.length, responses: responses.length, http200: responses.filter(r => r.status === 200).length, runtimeErrors: responses.filter(r => r.error !== null).length, delivered: ok.length,
        schemaValid: ok.filter(r => r.reply !== "invalid").length, truncated: ok.filter(r => r.finish === "length").length,
        reasoningPresent: ok.filter(r => r.reasoningChars > 0 || r.content.includes("<think>")).length,
        hiddenTokens: { max: Math.max(...ok.map(r => r.hiddenTokens ?? 0)), repliesOver10: ok.filter(r => (r.hiddenTokens ?? 0) > 10).length,
          method: "completion tokens minus /tokenize count of delivered content; a few tokens of end/format overhead are normal" },
        passByCase: Object.fromEntries(devCases.map(c => [c.id, attempts.filter(a => a.caseId === c.id).map(a => a.score.pass)])),
        responseMs: { n: times.length, median: percentile(times, 0.5), p95: percentile(times, 0.95), max: Math.max(...times), method: "nearest rank, wall clock per HTTP response, includes clarification turns" },
      },
      attempts,
      profile: profileReplies(responses),
    });
    checkpoint();
  }
  report.finishedAt = new Date().toISOString();
  checkpoint();
  console.log(`\nreport: ${file}`);
}

process.once("SIGINT", () => { void (async () => { checkpoint(); for (const server of activeServers) await stop(server); process.exit(130); })(); });
try { await main(); } finally { checkpoint(); for (const server of activeServers) await stop(server); }
