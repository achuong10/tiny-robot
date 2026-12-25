import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createAttempt, pendingRequest, reduce } from "../application/attempt.ts";
import { bestKey, turnScore } from "../application/score.ts";
import { sameCell } from "../domain/world.ts";
import type { Cell, World } from "../domain/world.ts";
import { host, isNative } from "../inference/host.ts";
import type { CatalogModel, Generation, HostState, Progress as DownloadProgress, RuntimeInfo } from "../inference/host.ts";
import { buildRequest, PROMPT_VERSION, rulesFor } from "../inference/request.ts";
import type { Card, Lesson } from "../lessons/lesson.ts";
import { observe } from "../lessons/observation.ts";
import { LESSONS, lessonById, savedLesson } from "../lessons/registry.ts";
import type { Mood } from "../rendering/scene.ts";
import { addTurn, emptyProgress, emptySessions, evidenceTurn, parseProgress, parseSessions, playReplay, recordBest, replayAdvance, replayFinished as finishedReplay, replayFrames, replayWorld as replayShown, sameRequestContract, supportedTurn } from "../storage/records.ts";
import type { Progress, Replay, Sessions, TurnRecord } from "../storage/records.ts";
import { RoomView } from "./RoomView.tsx";
import { turnControls } from "./turn-controls.ts";
import { ModelManager } from "./ModelManager.tsx";
import { ComparisonPanel } from "./ComparisonPanel.tsx";
import { comparable } from "../application/comparison.ts";
import type { ComparableTurn } from "../application/comparison.ts";
import { addComparison, emptyComparisons, parseComparisons } from "../storage/comparisons.ts";
import type { Comparison, Comparisons } from "../storage/comparisons.ts";
import { parsePreferences, writeQueue } from "../storage/preferences.ts";
import { equipmentNotes, equipmentRules } from "./equipment.ts";

// Play screen: one hundred lessons, one installed model, real local
// inference. The simulator decides every move; the room animates committed
// steps; each lesson's private evaluator scores the session.

const TONES = { red: ["#f25a52", "#dc3b36", "#b52b29"], blue: ["#5592f2", "#3070de", "#2457b5"], yellow: ["#e6b83d", "#b88b21", "#92701a"], green: ["#67b78b", "#348761", "#246949"] } as const;
const cubeTone = (id: string) => id === "cube-d" ? "green" : id === "cube-c" ? "yellow" : id === "cube-b" ? "blue" : "red";
const LEVEL_GROUPS = Array.from({ length: Math.ceil(LESSONS.length / 10) }, (_, i) => {
  const levels = LESSONS.slice(i * 10, (i + 1) * 10);
  return { levels, label: `${levels[0]!.info.number}–${levels.at(-1)!.info.number} · ${levels[0]!.info.puzzle?.chapter ?? ["Foundations", "Planning", "Workshop equipment"][i] ?? "Lessons"}` };
});
function CubeIcon({ tone, letter, size }: { tone: keyof typeof TONES; letter: string; size: number }) {
  const [top, left, right] = TONES[tone];
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M20 4 36 12 20 20 4 12Z" fill={top} /><path d="M4 12 20 20 20 37 4 29Z" fill={left} />
    <path d="M20 20 36 12 36 29 20 37Z" fill={right} />
    {/* Letter on the left face, mapped like the in-room decal (100 x 100 face square). */}
    <g transform="matrix(0.16 0.08 0 0.17 4 12)">
      <text x="50" y="54" textAnchor="middle" dominantBaseline="central" fontSize="70" fontWeight="800" fill="#fff" fillOpacity="0.94">{letter}</text>
    </g>
  </svg>;
}
function DockIcon({ size, number }: { size: number; number?: string | undefined }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <defs><pattern id="hazard" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="#f2c230" /><rect width="3" height="6" fill="#262a2e" /></pattern></defs>
    <rect x="3" y="3" width="34" height="34" rx="5" fill="url(#hazard)" stroke="#262a2e" strokeWidth="1.5" />
    <rect x="9" y="9" width="22" height="22" rx="4" fill="#46525c" />
    <rect x="13.5" y="15" width="13" height="10" rx="3.5" fill="#d3d9de" />
    <rect x="16.5" y="18" width="2.5" height="4" rx="1.2" fill="#46525c" /><rect x="21" y="18" width="2.5" height="4" rx="1.2" fill="#46525c" />
    {number && <><circle cx="33" cy="7" r="6.5" fill="#fffcf6" stroke="#cfc4b1" strokeWidth="1.2" />
      <text x="33" y="7.4" textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700" fill="#203c32">{number}</text></>}
  </svg>;
}
function StripIcon({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <defs><pattern id="strip-paint" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="7" fill="#c3cfe1" /><rect width="3.2" height="7" fill="#46638f" /></pattern></defs>
    <rect x="4" y="4" width="32" height="32" rx="5" fill="url(#strip-paint)" stroke="#46638f" strokeWidth="1.5" />
  </svg>;
}
const Icon = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
const PLAY = "M6 3.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L7.2 3.1A.8.8 0 0 0 6 3.8Z";
const STOP = "M5 4h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z";
const RESET = "M10 3a7 7 0 1 1-6.6 9.3l1.9-.6A5 5 0 1 0 6.5 6.4L8.6 8.5H3V2.9l2.1 2.1A7 7 0 0 1 10 3Z";

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(2)} GB`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const newId = () => crypto.randomUUID();
const label = (w: World, id: string) => w.cubes.find(c => c.id === id)?.label ?? w.docks.find(d => d.id === id)?.label ?? id;
const digits = (text: string) => text.replace(/\D+/g, "") || undefined;
const where = (w: World, id: string): string => {
  const cube = w.cubes.find(c => c.id === id);
  return !cube ? "missing" : cube.cell ? `at (${cube.cell.x}, ${cube.cell.y})` : "carried by the robot";
};
const zoneName = (id: string) => id.replace(/-/g, " ");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const cellText = (c: Cell) => `(${c.x}, ${c.y})`;

// Text summary of the room shown, for assistive technology: the actual cubes,
// docks and marked cells of this world, plus the goal status.
function roomSummary(w: World, title: string, status: string): string {
  const held = w.cubes.find(c => c.id === w.held)?.label;
  const parts = [`${title} room. Robot at ${cellText(w.robot)}${held ? `, carrying ${held}` : ""}.`];
  for (const c of w.cubes) parts.push(`${c.label} ${where(w, c.id)}.`);
  for (const d of w.docks) {
    const on = w.cubes.find(c => c.cell !== null && sameCell(c.cell, d.cell));
    parts.push(`${d.label} at ${cellText(d.cell)}${on ? `, holding ${on.label}` : ""}.`);
  }
  for (const id of Object.keys(w.zones).sort())
    parts.push(`${capital(zoneName(id))} on floor cells ${(w.zones[id] ?? []).map(cellText).join(", ")}; the robot can drive across it.`);
  if (w.walls.length) parts.push(`Divider walls block cells ${w.walls.map(cellText).join(", ")}.`);
  parts.push(...equipmentNotes(w));
  parts.push(`Energy ${w.energy}.`, status);
  return parts.join(" ");
}

// What a saved turn says about its own result, never reinterpreted by the live lesson.
const savedResult = (t: TurnRecord): string => t.met ? "Goal met."
  : t.version !== 1 && t.result.delivered && t.result.route === "missed" ? "Delivered; route constraint missed." : "Goal not met.";

type Setup = "checking" | "browser" | "choose" | "downloading" | "loading" | "ready";

export function App() {
  const [lessonId, setLessonId] = useState(LESSONS[0]?.info.id ?? "first-room");
  const [revealedHints, setRevealedHints] = useState(0);
  const lesson = lessonById(lessonId);
  const [s, dispatch] = useReducer(reduce, null, () => createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, null));
  const [hostState, setHostState] = useState<HostState | null>(null);
  const [setup, setSetup] = useState<Setup>(isNative() ? "checking" : "browser");
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null);
  const [download, setDownload] = useState<DownloadProgress | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [answer, setAnswer] = useState("");
  const [settled, setSettled] = useState<World>(s.world);
  const [stopSignal, setStopSignal] = useState(0);
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const [sessions, setSessions] = useState<Sessions>(emptySessions);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [notice, setNotice] = useState<string | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [lastReply, setLastReply] = useState<Generation | null>(null);
  const [selectedId, setSelectedId] = useState("gemma-4-e4b-it-qat-q4_0");
  const [manage, setManage] = useState(false), [hostBusy, setHostBusy] = useState(false);
  const [pairs, setPairs] = useState<Comparisons>(emptyComparisons);
  const [comparison, setComparison] = useState<{ source: ComparableTurn; pair?: Comparison } | null>(null);
  const operation = useRef(false), selectedRef = useRef(selectedId), transport = useRef(false);
  const loadOperation = useRef<string | null>(null), downloadOperation = useRef<string | null>(null);
  selectedRef.current = selectedId;
  const currentAttempt = useRef(s); currentAttempt.current = s;
  const stores = useRef(writeQueue(host.writeStore));
  const pairsRef = useRef<Comparisons>(emptyComparisons), pairWrites = useRef<Promise<void>>(Promise.resolve());
  const sent = useRef<string | null>(null), saved = useRef<number>(0), lessonSession = useRef(newId());
  const timings = useRef<Generation[]>([]);
  const turnRuntime = useRef<RuntimeInfo | null>(null);
  const instructionBox = useRef<HTMLInputElement>(null), answerBox = useRef<HTMLInputElement>(null), primary = useRef<HTMLButtonElement>(null);
  const replayBack = useRef<HTMLButtonElement>(null);
  const historyList = useRef<HTMLOListElement>(null);

  const model: CatalogModel | undefined = hostState?.catalog.find(m => m.id === selectedId);
  // Live play needs the selected model itself running: a comparison can leave
  // another model loaded, and turns and scores must name the model that played.
  const live = setup === "ready" && runtime !== null && runtime.modelId === selectedId;
  const running: CatalogModel | undefined = hostState?.catalog.find(m => m.id === runtime?.modelId);
  // During a download the setup card describes the model being fetched, which
  // the Models panel may have started for a model other than the selected one.
  const setupModel = setup === "downloading" && download ? hostState?.catalog.find(m => m.id === download.id) ?? model : model;

  // Startup: host state, saved records, and the installed model if there is one.
  const refresh = useCallback(async () => { const st = await host.state(); setHostState(st); return st; }, []);
  const loadModel = useCallback(async (id: string, preserve = false): Promise<RuntimeInfo | null> => {
    if (operation.current || transport.current) return null;
    operation.current = true;
    const operationId = newId(); loadOperation.current = operationId;
    if (!preserve) {
      if (id !== selectedRef.current) {
        dispatch({ type: "model", modelSessionId: null, force: true }); lessonSession.current = newId();
        setInstruction(""); setAnswer(""); setLastReply(null); timings.current = []; turnRuntime.current = null;
      }
      selectedRef.current = id; setSelectedId(id);
      void stores.current("settings", { version: 1, modelId: id }).catch(e => setNotice(`Could not save model choice: ${String(e)}`));
    }
    setSetupError(null); setRuntime(null); setHostState(st => st ? { ...st, runtime: null } : st); setSetup("loading");
    try {
      const info = await host.load(id, operationId);
      setRuntime(info);
      setHostState(st => st ? { ...st, runtime: info } : st);
      setSetup("ready");
      return info;
    } catch (e) { setRuntime(null); setHostState(st => st ? { ...st, runtime: null } : st); setSetupError((e as Error).message); setSetup("choose"); return null; }
    finally { operation.current = false; loadOperation.current = null; }
  }, []);
  useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;
    (async () => {
      try {
        const [st, sessionsRead, progressRead, settingsRead, pairsRead] = await Promise.all([refresh(), host.readStore("sessions"), host.readStore("progress"), host.readStore("settings"), host.readStore("comparisons")]);
        if (cancelled) return;
        const ps = parseSessions(sessionsRead.json), pp = parseProgress(progressRead.json);
        setSessions(ps.value); setProgress(pp.value);
        const prefs = parsePreferences(settingsRead.json, st.catalog.map(m => m.id)), comparisons = parseComparisons(pairsRead.json);
        pairsRef.current = comparisons.value; setPairs(comparisons.value);
        setNotice([sessionsRead.notice, progressRead.notice, settingsRead.notice, pairsRead.notice, ps.notice, pp.notice, prefs.notice, comparisons.notice].filter(Boolean).join(" ") || null);
        const first = st.catalog.find(m => m.id === prefs.value.modelId) ?? st.catalog[0];
        if (first) { selectedRef.current = first.id; setSelectedId(first.id); }
        if (st.runtime) { selectedRef.current = st.runtime.modelId; setSelectedId(st.runtime.modelId); setRuntime(st.runtime); setSetup("ready"); }
        else if (first && st.installed.includes(first.id)) await loadModel(first.id);
        else setSetup("choose");
      } catch (e) { if (!cancelled) { setSetupError((e as Error).message); setSetup("choose"); } }
    })();
    return () => { cancelled = true; };
  }, [refresh, loadModel]);
  useEffect(() => { if (!isNative()) return; const off = host.onProgress(setDownload); return () => { void off.then(f => f()); }; }, []);

  // The same catalog model may be reloaded. A runtime restart must preserve the
  // scored lesson; an actual model switch uses the reducer's separate model event.
  useEffect(() => { dispatch({ type: "runtime", modelSessionId: runtime?.sessionId ?? null }); }, [runtime?.sessionId]);

  const startDownload = async (id = selectedId) => {
    const target = hostState?.catalog.find(m => m.id === id);
    if (!target || operation.current || transport.current) return;
    operation.current = true;
    const operationId = newId(); downloadOperation.current = operationId;
    setSetupError(null); setDownload({ id, received: 0, total: target.bytes, stage: "downloading" }); setSetup("downloading");
    try { await host.download(id, operationId); await refresh(); }
    catch (e) { setSetupError((e as Error).message); setSetup("choose"); }
    finally { operation.current = false; downloadOperation.current = null; setDownload(null); setSetup(runtime ? "ready" : "choose"); }
  };
  const removeModel = async (id: string) => {
    if (operation.current || transport.current) return;
    operation.current = true; setSetupError(null); setSetup("loading");
    try {
      if (runtime?.modelId === id) { await host.unload(); setRuntime(null); }
      await host.remove(id); const st = await refresh(); setSetup(st.runtime ? "ready" : "choose");
    } catch (e) { setSetupError(String(e)); const st = await refresh(); setRuntime(st.runtime); setSetup(st.runtime ? "ready" : "choose"); }
    finally { operation.current = false; }
  };

  // Send the pending request once; stale replies are ignored by the reducer's ticket check.
  useEffect(() => {
    const p = pendingRequest(s);
    if (!p || !runtime) return;
    const key = `${p.ticket.requestId}/${p.ticket.attemptId}/${p.ticket.revision}`;
    if (sent.current === key) return;
    sent.current = key;
    transport.current = true; setHostBusy(true);
    const ticket = p.ticket;
    host.generate(runtime.sessionId, p.request, p.request.maxOutputTokens, ticket.requestId).then(async g => {
      if (currentAttempt.current.pending?.requestId === ticket.requestId) {
        timings.current.push(g); setLastReply(g);
        if (g.status === "ok") dispatch({ type: "reply", ticket, raw: g.content });
        else if (g.status === "timeout") dispatch({ type: "timeout", ticket });
        else if (g.status === "error") dispatch({ type: "failure", ticket, message: g.error ?? "The runtime returned an error." });
      }
      if (g.status !== "ok") {
        const st = await refresh();
        if (!st.runtime) { setRuntime(null); setSetupError("The model stopped and needs to be loaded again."); setSetup("choose"); }
      }
    }).catch(e => {
      dispatch({ type: "failure", ticket, message: (e as Error).message });
      return refresh().then(st => { if (!st.runtime) { setRuntime(null); setSetup("choose"); } });
    }).finally(() => { transport.current = false; setHostBusy(false); });
  }, [s, runtime, refresh]);

  // Execution: the reducer commits one microstep after the room shows the previous one.
  useEffect(() => { if (s.phase === "executing" && s.cursor === 0) dispatch({ type: "advance" }); }, [s.phase, s.cursor]);
  const onSettled = (w: World) => {
    setSettled(w);
    if (replay) { const next = replayAdvance(replay, w); if (next !== replay) setReplay(next); return; }
    if (s.phase === "executing" && w === s.world) dispatch({ type: "advance" });
  };

  const evaluation = lesson.evaluator.evaluate(s.world, s.facts);
  const met = s.outcome !== null && evaluation.met;
  const score = met ? turnScore(s.turns, model?.multiplier ?? 1) : null;
  const shown = settled === s.world;
  // Replay has its own presentation boundary; only the live turn gates gameplay.
  const { busy: turnBusy, settling } = turnControls(s, replay ? s.world : settled);
  const busy = turnBusy || hostBusy;
  const feedback = s.outcome !== null && shown ? lesson.feedback(s, evaluation) : null;

  // Save each finished turn once, after it has been shown, with the session
  // evidence before and after it.
  useEffect(() => {
    const completedRuntime = turnRuntime.current;
    if (s.outcome === null || !shown || saved.current === s.attemptId || s.attemptId === 0 || !completedRuntime || !model || !hostState) return;
    saved.current = s.attemptId;
    if (completedRuntime.modelId !== model.id) { setNotice("This turn was not saved: it did not run on the selected model."); return; }
    const at = new Date().toISOString();
    const record = evidenceTurn({ ...s, outcome: s.outcome }, lesson, { id: newId(), sessionId: lessonSession.current, at, score,
      model: { id: model.id, name: model.name, sha256: model.sha256, backend: completedRuntime.backend, runtimeBuild: hostState.runtimeBuild, multiplier: model.multiplier },
      settings: model.settings, timings: timings.current.map(g => ({ ms: g.ms, firstTokenMs: g.firstTokenMs, completionTokens: g.completionTokens })) });
    timings.current = [];
    const nextSessions = addTurn(sessions, record);
    setSessions(nextSessions);
    void stores.current("sessions", nextSessions).catch(e => setNotice(`Could not save this turn: ${(e as Error).message}`));
    if (score !== null) {
      const nextProgress = recordBest(progress, bestKey(lesson.info.id, model.id), score, s.turns, at);
      if (nextProgress !== progress) {
        setProgress(nextProgress);
        void stores.current("progress", nextProgress).catch(e => setNotice(`Could not save the score: ${(e as Error).message}`));
      }
    }
  }, [s, shown, runtime, model, hostState, score, sessions, progress, lesson]);

  // Focus follows the task: the reply box for a question, the instruction box after a turn.
  useEffect(() => { if (s.phase === "clarifying") answerBox.current?.focus(); }, [s.phase]);
  useEffect(() => { if (feedback && !met) instructionBox.current?.focus(); else if (feedback && met) primary.current?.focus(); }, [feedback !== null, met]);
  useEffect(() => { if (replay) replayBack.current?.focus(); }, [replay?.record.id]);
  // Accepted submissions leave a fresh composer; failed turns remain editable.
  useEffect(() => { if (s.attemptId > 0) setInstruction(""); }, [s.attemptId]);
  useEffect(() => {
    if (s.outcome && s.cursor === 0 && (s.outcome.kind !== "executed" || s.outcome.error !== null))
      setInstruction(text => text || s.instruction);
  }, [s.outcome]);
  useEffect(() => {
    if (historyList.current) historyList.current.scrollTop = historyList.current.scrollHeight;
  }, [s.turns, s.transcript.length, replay?.record.id]);

  const run = () => {
    if (!live || !runtime || met || busy || instruction.trim() === "") return;
    turnRuntime.current = runtime;
    setReplay(null); timings.current = [];
    dispatch({ type: "run", instruction, requestId: newId() });
  };
  const sendAnswer = (text: string) => {
    if (text.trim() === "") return;
    dispatch({ type: "answer", text, requestId: newId() }); setAnswer("");
  };
  const stop = () => {
    const generating = s.phase === "generating";
    dispatch({ type: "stop" }); setStopSignal(n => n + 1);
    if (generating && s.pending) void host.cancelGeneration(s.pending.requestId);
  };
  const reset = () => {
    if (settling) return;
    if (s.phase === "generating" && s.pending) void host.cancelGeneration(s.pending.requestId);
    dispatch({ type: "reset" }); setReplay(null); lessonSession.current = newId(); timings.current = [];
    setTimeout(() => instructionBox.current?.focus(), 0);
  };
  // Another lesson starts its own room and session; the loaded model and
  // saved records stay. Not while the robot is busy or a replay is shown.
  const modelWorking = setup === "loading" || setup === "downloading";
  const pickerLocked = busy || replay !== null || modelWorking;
  const selectLesson = (next: Lesson) => {
    if (next.info.id === lessonId || pickerLocked) return;
    dispatch({ type: "select", initial: next.info.create(), zoneDescriptions: next.info.zoneDescriptions });
    setLessonId(next.info.id); lessonSession.current = newId(); timings.current = [];
    setInstruction(""); setAnswer("");
    setRevealedHints(0);
    setTimeout(() => (instructionBox.current ?? primary.current)?.focus(), 0);
  };
  const startReplay = (record: TurnRecord) => {
    const frames = replayFrames(record);
    if (!frames || busy) return;
    const start: Replay = { record, frames, index: 0 };
    // A room already showing the starting world will not report it again.
    setReplay(settled === roomWorld ? playReplay(start, settled) : start);
  };
  const leaveReplay = () => {
    setReplay(null);
    setTimeout(() => (met ? primary.current : instructionBox.current ?? primary.current)?.focus(), 0);
  };

  const replayWorld = replay ? replayShown(replay) : null;
  const roomWorld = replayWorld ?? s.world;
  const replayFinished = replay !== null && finishedReplay(replay, settled);
  // A replay shows its own record's lesson, goal, card and results.
  const replayLesson = replay ? savedLesson(replay.record.lessonId, replay.record.lessonVersion) : undefined;
  const goalDeliveries = (replay ? replayLesson : lesson.info)?.goalDeliveries;
  const goalCubes = (replay ? replayLesson : lesson.info)?.goalCubes;
  const puzzle = (replay ? replayLesson : lesson.info)?.puzzle;
  const lessonIndex = LESSONS.findIndex(l => l.info.id === lessonId);
  const view: Readonly<{ id: string; number: number | null; title: string; goal: string | null; card: Card | null; energy: number | null }> = replay
    ? { id: replay.record.lessonId, number: replayLesson?.number ?? null, title: replayLesson?.title ?? `Saved lesson “${replay.record.lessonId}”`,
      goal: replay.record.version !== 1 ? replay.record.goal : replayLesson?.goal ?? null,
      card: replay.record.version !== 1 ? replay.record.card : null, energy: replayLesson?.create().energy ?? null }
    : { id: lesson.info.id, number: lesson.info.number, title: lesson.info.title, goal: lesson.info.goal, card: lesson.evaluator.card, energy: s.initial.energy };
  const lessonName = view.number === null ? view.title : `Lesson ${view.number}`;
  const zoneIds = Object.keys(roomWorld.zones).sort();
  const route = replay ? replay.record.version !== 1 ? replay.record.result.route : null : evaluation.route;
  const detailReply = replay ? replay.record.reply : s.plan?.reply;
  const detailTranscript = replay ? replay.record.transcript : s.transcript;
  const detailUnanswered = replay ? replay.record.version !== 1 ? replay.record.unanswered : null : s.phase === "stopped" ? s.unanswered : null;
  const detailWorld = replay ? replay.record.startWorld : s.turnStart;
  const detailZones = replay ? replayLesson?.zoneDescriptions : s.zoneDescriptions;
  const detailPrompt = replay ? replay.record.promptVersion : PROMPT_VERSION;
  const requestAvailable = !replay || (sameRequestContract(replay.record) && detailZones !== undefined);
  const mood: Mood = replay ? "idle" : s.phase === "generating" ? "waiting" : s.phase === "clarifying" ? "questioning"
    : met && shown ? "success" : feedback && (s.outcome?.kind === "invalid_reply" || s.outcome?.kind === "runtime_error" || (s.outcome?.kind === "executed" && s.outcome.error)) ? "blocked" : "idle";
  const summary = roomSummary(roomWorld, lessonName, replay ? `Replay of a saved turn. ${savedResult(replay.record)}`
    : met ? "Goal met." : route === "missed" ? "Route constraint missed." : "Goal not met yet.");
  // Replay shows the best score of the model that played the saved turn.
  const bestModel = replay ? replay.record.model.id : model?.id;
  const best = bestModel ? progress.best[bestKey(view.id, bestModel)] : undefined;
  const status = replay ? replayFinished
    ? `Replay finished. ${savedResult(replay.record)}`
    : `Replaying turn ${replay.record.turn} from ${new Date(replay.record.at).toLocaleString()}.`
    : !live ? "Load a model to start." : s.phase === "generating" ? "The robot is reading your instruction…"
    : s.phase === "clarifying" ? "The robot asked a question." : s.phase === "executing" ? "The robot is carrying out its plan."
    // The last committed step is still animating; its result follows.
    : s.outcome !== null && !shown ? "The robot is carrying out its plan."
    : feedback ? feedback.result : s.turns === 0 ? "Write an instruction for the robot." : "Your next instruction continues from here.";
  const detailInstruction = replay ? replay.record.instruction : s.instruction || instruction || lesson.info.suggestion;
  const request = useMemo(() => buildRequest({ observation: observe(detailWorld, detailZones ?? {}), instruction: detailInstruction, transcript: detailTranscript }),
    [detailWorld, detailZones, detailInstruction, detailTranscript]);
  const historySession = replay ? replay.record.sessionId : lessonSession.current;
  const historyTurn = replay ? replay.record.turn : s.turns;
  const prompts = sessions.turns.filter(t => t.sessionId === historySession && t.turn < historyTurn)
    .sort((a, b) => a.turn - b.turn);
  const activePrompt = replay ? replay.record : s.turns > 0
    ? { turn: s.turns, instruction: s.instruction, transcript: s.transcript } : null;
  const pickerNote = replay ? "Leave the replay to change lessons." : busy ? "Stop the robot to change lessons."
    : "Changing lessons starts a fresh room.";

  const mutatePairs = (change: (current: Comparisons) => Comparisons): Promise<void> => {
    const nextWrite = pairWrites.current.catch(() => {}).then(async () => {
      const next = change(pairsRef.current);
      await stores.current("comparisons", next); pairsRef.current = next; setPairs(next);
    });
    pairWrites.current = nextWrite; return nextWrite;
  };
  const savePair = (pair: Comparison) => mutatePairs(current => addComparison(current, pair));
  const refreshRuntime = async () => { const state = await refresh(); setRuntime(state.runtime); return state.runtime; };
  // Back from a comparison: restore the selected model, or unload the other
  // one, so the live room never plays a model it would record as another.
  const closeComparison = async () => {
    let state = await refresh();
    if (state.runtime?.modelId !== selectedRef.current && state.installed.includes(selectedRef.current)) { await loadModel(selectedRef.current, true); state = await refresh(); }
    if (state.runtime && state.runtime.modelId !== selectedRef.current) { await host.unload(); state = await refresh(); }
    setRuntime(state.runtime); setSetup(state.runtime ? "ready" : "choose"); setComparison(null);
    setTimeout(() => (met ? primary.current : instructionBox.current ?? primary.current)?.focus(), 0);
  };
  if (comparison && hostState) return <div className="app"><header className="topbar"><span className="brand">Tiny Robot</span><span>Comparison</span><span className="badge">{running?.name ?? "No model loaded"}</span></header>
    <ComparisonPanel source={comparison.source} pair={comparison.pair} catalog={hostState.catalog} installed={hostState.installed}
      runtime={runtime} runtimeBuild={hostState.runtimeBuild} reduced={reduced} canSave={pairs.pairs.length < 5} load={id => loadModel(id, true)} refreshRuntime={refreshRuntime}
      cancelLoad={async () => { if (loadOperation.current) await host.cancelLoad(loadOperation.current); }} onSave={savePair} onClose={closeComparison} /></div>;

  return <div className="app">
    <header className="topbar">
      <span className="brand">Tiny Robot</span>
      <div className="lessons">
        <div className="level-navigation">
        <button className="level-step" aria-label="Previous level" disabled={pickerLocked || lessonIndex <= 0} onClick={() => selectLesson(LESSONS[lessonIndex - 1]!)}>‹</button>
        <label className="lesson-picker">Level
          <select aria-label="Lesson" aria-describedby="lesson-note" value={lessonId} disabled={pickerLocked}
            onChange={e => selectLesson(lessonById(e.target.value))}>
            {LEVEL_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.levels.map(l => <option key={l.info.id} value={l.info.id}>{String(l.info.number).padStart(2, "0")} · {l.info.title}</option>)}</optgroup>)}
          </select>
          <span className="lesson-count">of {LESSONS.length}</span>
        </label>
        <button className="level-step" aria-label="Next level" disabled={pickerLocked || lessonIndex >= LESSONS.length - 1} onClick={() => selectLesson(LESSONS[lessonIndex + 1]!)}>›</button>
        </div>
        <span className="lesson-title"><span className="lesson">{replay ? "Replay · " : ""}{view.number === null ? "" : `${String(view.number).padStart(2, "0")} / `}{view.title}</span>
          <span id="lesson-note" className="lesson-note">{pickerNote}</span></span>
      </div>
      <div className="model-toolbar"><span className="badge">{replay ? `Replay · ${replay.record.model.name}` : runtime && running ? `${running.name} · ${runtime.backend === "vulkan" ? "Graphics card" : "Processor"} · ×${running.multiplier.toFixed(1)}` : "No model loaded"}</span>
        {isNative() && <button className="link" disabled={busy || replay !== null || modelWorking} onClick={() => setManage(x => !x)}>Models</button>}</div>
    </header>
    {notice && <p className="notice" role="status">{notice} <button className="link" onClick={() => setNotice(null)}>Dismiss</button></p>}
    {manage && hostState && <ModelManager state={hostState} busy={busy || modelWorking} loading={setup === "loading"} download={download} error={setupError}
      onUse={id => void loadModel(id)} onDownload={id => void startDownload(id)} onRemove={id => void removeModel(id)}
      onCancel={() => { if (downloadOperation.current) void host.cancelDownload(downloadOperation.current); if (loadOperation.current) void host.cancelLoad(loadOperation.current); }} onClose={() => setManage(false)} />}
    <main className="play">
      <section className="stage" aria-label="Room view">
        {puzzle && <div className="room-hud" aria-label="Puzzle resources"><span>Energy <strong>{roomWorld.energy}</strong></span><span>Turn <strong>{replay ? replay.record.turn : s.turns}</strong></span><span>{roomWorld.size} × {roomWorld.size}</span></div>}
        <RoomView world={roomWorld} animate={replay !== null || s.phase === "executing" || s.phase === "finished" || s.phase === "stopped"}
          mood={mood} speed={1} reducedMotion={reduced} bubble={!replay && s.phase === "clarifying" ? s.question?.question ?? null : null}
          stopSignal={stopSignal} summary={summary} onSettled={onSettled} />
      </section>
      <aside className={`goal-card${view.number !== null && view.number >= 7 ? " complex" : ""}${puzzle ? " puzzle" : ""}`} aria-labelledby="goal-title">
        <h2 id="goal-title">Goal</h2>
        {puzzle && <div className="puzzle-assistance"><p>{puzzle.chapter} · {puzzle.assistance}</p>
          {!replay && puzzle.hints.length > 0 && <button className="secondary" disabled={revealedHints >= puzzle.hints.length} onClick={() => setRevealedHints(n => n + 1)}>{revealedHints >= puzzle.hints.length ? "All clues revealed" : `Reveal clue (${revealedHints + 1}/${puzzle.hints.length})`}</button>}
          {!replay && revealedHints > 0 && <ol aria-label="Revealed clues">{puzzle.hints.slice(0, revealedHints).map(h => <li key={h}>{h}</li>)}</ol>}
        </div>}
        <div className={`goal-visual${goalDeliveries ? " deliveries" : ""}`} aria-hidden="true">
          {goalCubes ? <span className="manifest-cubes">{goalCubes.map(id => <CubeIcon key={id} tone={cubeTone(id)} letter={id.slice(-1).toUpperCase()} size={44} />)}<span>Dispatch manifest</span></span>
          : goalDeliveries ? goalDeliveries.map(t => <span className="delivery-goal" key={t.cubeId}>
            <CubeIcon tone={cubeTone(t.cubeId)} letter={t.cubeId.slice(-1).toUpperCase()} size={44} />
            <span className="arrow">→</span><DockIcon size={44} number={digits(roomWorld.docks.find(d => d.id === t.dockId)?.label ?? "")} />
          </span>) : <><CubeIcon tone="red" letter="A" size={64} /><span className="arrow">→</span>
          {view.card ? <span className="task-card"><span>Task card</span><DockIcon size={48} number={digits(view.card.label)} /></span>
            : <DockIcon size={60} number={roomWorld.docks.length > 1 ? undefined : digits(roomWorld.docks[0]?.label ?? "")} />}</>}
        </div>
        <p className="goal-text">{view.goal === null ? "This build does not have this saved lesson's goal." : view.goal.replace(/ (\d)/g, " $1")}</p>
        {view.card && <p className="card-note">Your task card: <strong>{view.card.label}</strong>. It is never sent to the robot.</p>}
        {zoneIds.length > 0 && <div className="legend">
          <StripIcon size={30} />
          <p><strong>{zoneIds.map(id => capital(zoneName(id))).join("; ")}</strong>: painted floor. The robot can drive across it; walls block, markings do not.</p>
        </div>}
        {equipmentNotes(roomWorld).length > 0 && <details className="equipment" key={view.id} open={!puzzle}>
          <summary>{puzzle ? "Equipment and rules" : "Equipment · P = plate · + = charger"}</summary>
          {puzzle && <p>P: plate · L: memory gate · &: all plates · T: transfer · Letters: socket keys. Arrows restrict entry.</p>}
          {puzzle && <ul>{equipmentRules(roomWorld).map(rule => <li key={rule}>{rule}</li>)}</ul>}
          <ul>{equipmentNotes(roomWorld).map(note => <li key={note}>{note}</li>)}</ul>
        </details>}
        <div className={!feedback ? "status" : met ? "status met" : s.outcome?.kind === "stopped" ? "status stopped" : "status unmet"}>
          <p role="status">{status}</p>
          {!replay && feedback?.problem && <p className="detail">{feedback.problem}</p>}
          {!replay && feedback?.next && <p className="detail">{feedback.next}</p>}
          {!replay && score !== null && shown && <p className="score">Score <strong>{score}</strong> · {s.turns} {s.turns === 1 ? "turn" : "turns"}</p>}
          {replayFinished && replay.record.score !== null && <p className="score">Saved score <strong>{replay.record.score}</strong></p>}
        </div>
        {route !== null && <p className={route === "missed" ? "route missed" : "route"}>
          {replay ? route === "missed" ? "After this turn: a restricted zone was entered; route constraint missed." : "After this turn: route constraints kept."
            : route === "missed" ? "A restricted zone was entered this session. Route constraint missed." : "Route constraints kept this session."}
        </p>}
        <dl className="facts">
          <div><dt>Turn</dt><dd>{replay ? replay.record.turn : s.turns}</dd></div>
          <div><dt>Energy</dt><dd>{roomWorld.energy}{view.energy === null || roomWorld.docks.some(d => d.charge) ? "" : ` / ${view.energy}`}</dd></div>
          <div><dt>Best</dt><dd>{best ? best.score : "–"}</dd></div>
        </dl>
        {activePrompt && <section className="prompt-history" aria-label="Your prompts">
          <h3>Your prompts</h3>
          <ol ref={historyList} tabIndex={0} aria-label="Submitted prompts">
            {[...prompts, activePrompt].map(t => <li key={t.turn}>
              <span className="prompt-number">{t.turn}</span><div>
                <p>{t.instruction}</p>
                {t.transcript.map((x, i) => <p className="prompt-answer" key={i}><span>Reply:</span> {x.answer}</p>)}
              </div>
            </li>)}
          </ol>
        </section>}
      </aside>
      <section className="command" aria-label="Instruction and controls">
        {replay ? <>
          <div className="prompt-row">
            <label className="field"><span className="label">Saved instruction · {lessonName} · turn {replay.record.turn}</span>
              <input type="text" readOnly value={replay.record.instruction} />
            </label>
            <button ref={replayBack} className="secondary" onClick={leaveReplay}>Back to the live room</button>
          </div>
          <p className="hint">Replaying saved actions on this computer. No model request is sent.</p>
        </> : !live ? <SetupPanel setup={setup} model={setupModel} installed={!!setupModel && !!hostState?.installed.includes(setupModel.id)} download={download}
          error={setupError} onDownload={() => void startDownload()} onCancel={() => { if (downloadOperation.current) void host.cancelDownload(downloadOperation.current); if (loadOperation.current) void host.cancelLoad(loadOperation.current); }} onLoad={() => model && void loadModel(model.id)} primary={primary} />
        : s.phase === "clarifying" && s.question ? <>
          <div className="prompt-row">
            <label className="field">
              <span className="label">Robot asks</span>
              <span className="question">{s.question.question}</span>
              <input type="text" ref={answerBox} value={answer} maxLength={1000} placeholder="Type your reply" enterKeyHint="send"
                onChange={e => setAnswer(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) sendAnswer(answer); } }} />
            </label>
            <div className="controls">
              <button className="primary" disabled={answer.trim() === ""} onClick={() => sendAnswer(answer)}><Icon d={PLAY} />Reply</button>
              <button className="secondary" onClick={stop}><Icon d={STOP} />Stop</button>
            </div>
          </div>
          {s.question.optionIds.length > 0 && <div className="chips" role="group" aria-label="Reply with an option">
            {s.question.optionIds.map(id => <button key={id} className="chip" onClick={() => sendAnswer(label(s.turnStart, id))}>
              {id.startsWith("cube-") && <CubeIcon tone={cubeTone(id)} letter={id.slice(-1).toUpperCase()} size={28} />}
              {id.startsWith("dock-") && <DockIcon size={28} number={digits(label(s.turnStart, id))} />}
              {label(s.turnStart, id)}</button>)}
          </div>}
        </> : <>
          <div className="prompt-row">
            <label className="field">
              <span className="label">{met ? "Last instruction" : "Your instruction"}</span>
              <input type="text" ref={instructionBox} value={met ? s.instruction : instruction} maxLength={1000} placeholder={puzzle ? "Write your instruction." : `For example: “${lesson.info.suggestion}”`}
                enterKeyHint="send" disabled={busy || met} onChange={e => setInstruction(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) run(); } }} />
            </label>
            <div className="controls">
              {busy
                ? <button ref={primary} className="primary" onClick={stop}><Icon d={STOP} />Stop</button>
                : met ? <button ref={primary} className="primary" onClick={reset}><Icon d={RESET} />Play again</button>
                : <button ref={primary} className="primary" disabled={instruction.trim() === ""} onClick={run}><Icon d={PLAY} />Run</button>}
              {!met && <button className="secondary" disabled={settling || (s.turns === 0 && s.outcome === null)} onClick={reset}><Icon d={RESET} />Reset</button>}
            </div>
          </div>
          <p className="hint">{s.notice ?? (met ? "" : "Enter to send.")}
            {lastReply?.status === "ok" && !busy ? ` Last reply took ${seconds(lastReply.ms)}.` : ""}</p>
        </>}
      </section>
    </main>
    <section className="details" aria-label="Turn details">
      <div><h2>The robot’s reply</h2>
        {detailReply?.kind === "plan" ? <>
          <p>“{detailReply.interpretation}”</p>
          <ol>{detailReply.actions.map((a, i) => <li key={i}><code>{a.kind}</code> {label(detailWorld, "targetId" in a ? a.targetId : "objectId" in a ? a.objectId : a.destinationId)}
            {a.kind === "move_to" && a.avoidZoneIds.length > 0 ? `, avoiding ${a.avoidZoneIds.map(zoneName).join(", ")}` : ""}</li>)}</ol>
        </> : <p>{(replay ? replay.record.outcome : s.outcome)?.kind === "cannot_complete" ? "It replied that it cannot do this." : "No plan this turn yet."}</p>}
        {(detailTranscript.length > 0 || detailUnanswered) && <><h2>Questions this turn</h2><ul>
          {detailTranscript.map((x, i) => <li key={i}>Robot: “{x.question}” You: “{x.answer}”</li>)}
          {detailUnanswered && <li>Robot: “{detailUnanswered.question}” Not answered: the turn was stopped.</li>}
        </ul></>}
      </div>
      <div><h2>What the robot receives</h2>
        <p>{replay ? "Saved turn: " : ""}Fixed rules (prompt {detailPrompt}), the room below and your words. {view.card ? "The goal and task card are never sent." : "The goal card is never sent."}</p>
        {requestAvailable ? <>
          <details><summary>Room state</summary><pre>{request.ok ? request.request.messages[1]?.content : request.error}</pre></details>
          <details><summary>Rules</summary><pre>{rulesFor(observe(detailWorld, detailZones ?? {}))}</pre></details>
        </> : <p>{detailZones === undefined ? "This saved turn is from a lesson version this build does not have. Its original request cannot be reconstructed."
          : "This saved turn used a different prompt or protocol. Its original request cannot be reconstructed by this build."}</p>}
      </div>
      <div><h2>Saved turns</h2>
        {sessions.turns.length === 0 ? <p>Finished turns are saved on this computer and can be replayed without the model.</p>
          : <ul className="turns">{sessions.turns.slice(0, 8).map(t => {
            const info = savedLesson(t.lessonId, t.lessonVersion);
            return <li key={t.id}>
              <span>{info ? `Lesson ${info.number}` : "Unknown lesson"} · turn {t.turn}: “{t.instruction.slice(0, 60)}”{t.met ? ` · goal met, ${t.score}`
                : t.version !== 1 && t.result.route === "missed" && t.result.delivered ? " · route constraint missed" : ""}
                {supportedTurn(t) ? "" : " · limited details in this build"}</span>
              <div className="controls"><button className="link" disabled={busy || modelWorking || replayFrames(t) === null} onClick={() => startReplay(t)}>Replay</button>
                <button className="link" disabled={busy || modelWorking || replay !== null || !comparable(t)} onClick={() => { if (comparable(t)) setComparison({ source: t }); }}>Compare</button></div>
            </li>;
          })}</ul>}
        <p className="fine">Older turns replay as before. Exact comparison needs a turn recorded with the current model settings and decoding.</p>
        <h2>Saved comparisons · {pairs.pairs.length} / 5</h2>
        {pairs.pairs.length === 0 ? <p>Choose Compare on a new saved turn. Pairs stay after recent history is trimmed or a model is removed.</p> : <ul className="turns">{pairs.pairs.map(pair => <li key={pair.id}><span>{pair.mode === "prompt" ? "Wording" : "Model"} · {pair.a.model.name} / {pair.b.model.name}</span><div className="controls">
          <button className="link" disabled={busy || modelWorking || replay !== null} onClick={() => setComparison({ source: pair.a, pair })}>Open pair</button>
          <button className="link" disabled={busy || modelWorking} onClick={() => { void mutatePairs(current => ({ version: 1, pairs: current.pairs.filter(x => x.id !== pair.id) })).catch(e => setNotice(String(e))); }}>Delete pair</button></div></li>)}</ul>}
        <label className="toggle"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} />Reduce motion</label>
        {model && <p className="fine">{model.name} · {model.license} · {model.source}. Runtime llama.cpp {hostState?.runtimeBuild}.
          {runtime?.fallbackReason ? ` Using the processor because the graphics card runtime failed: ${runtime.fallbackReason}` : ""}</p>}
      </div>
    </section>
  </div>;
}

function SetupPanel(props: Readonly<{
  setup: Setup; model: CatalogModel | undefined; installed: boolean; download: DownloadProgress | null; error: string | null;
  onDownload: () => void; onCancel: () => void; onLoad: () => void; primary: React.RefObject<HTMLButtonElement | null>;
}>) {
  const { setup, model, download, error } = props;
  if (setup === "browser") return <p className="hint">Live models run only in the Tiny Robot desktop app. This browser view shows the room.</p>;
  if (setup === "checking" || !model) return <p className="hint" role="status">Checking installed models…</p>;
  if (setup === "loading") return <div className="operation-status"><p className="hint" role="status">Starting model…</p><button className="secondary" onClick={props.onCancel}>Cancel loading</button></div>;
  const pct = download ? Math.floor(download.received / download.total * 100) : 0;
  return <div className="setup">
    <div className="model-card">
      <h2>{model.name} <span className="tier">{model.tier}</span></h2>
      <p>{gb(model.bytes)} download, stored on this computer and used offline afterwards. Needs about {gb(model.bytes + 512e6)} free disk space.</p>
      <p className="fine">{model.note} License: {model.license}. Source: {model.source}.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
    {setup === "downloading" && download ? <div className="download">
      <progress max={download.total} value={download.received} aria-label="Download progress" />
      <span role="status">{download.stage === "verifying" ? "Verifying…" : `${gb(download.received)} of ${gb(download.total)} (${pct}%)`}</span>
      <button className="secondary" onClick={props.onCancel}>Cancel</button>
      <span className="fine">Cancelling removes the partial file; downloads restart from the beginning.</span>
    </div> : props.installed
      ? <button ref={props.primary} className="primary" onClick={props.onLoad}><Icon d={PLAY} />Load model</button>
      : <button ref={props.primary} className="primary" onClick={props.onDownload}>Download {gb(model.bytes)}</button>}
  </div>;
}
