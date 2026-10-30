import { useEffect, useRef, useState } from "react";
import { pendingRequest, reduce } from "../application/attempt.ts";
import type { Attempt } from "../application/attempt.ts";
import { comparable, comparisonLesson, extraExchanges, runMismatch, startComparison } from "../application/comparison.ts";
import type { ComparableTurn, ComparisonMode } from "../application/comparison.ts";
import { turnScore } from "../application/score.ts";
import type { World } from "../domain/world.ts";
import { equipmentNotes } from "./equipment.ts";
import { host } from "../inference/host.ts";
import type { CatalogModel, Generation, RuntimeInfo } from "../inference/host.ts";
import type { Comparison } from "../storage/comparisons.ts";
import { evidenceTurn, playReplay, replayFrames } from "../storage/records.ts";
import { RoomView } from "./RoomView.tsx";
import { wording } from "./wording.ts";

const uid = () => crypto.randomUUID();
const resultText = (t: ComparableTurn): string => t.met ? "Goal met" : t.result.route === "missed"
  ? t.result.delivered ? "Delivered; route constraint missed" : "Route constraint missed"
  : t.outcome.kind === "cannot_complete" ? `The model declined: ${t.outcome.reason}`
  : t.outcome.kind === "runtime_error" ? `Model error: ${t.outcome.message}`
  : t.outcome.kind === "invalid_reply" ? "Unusable reply; no actions executed"
  : t.outcome.kind === "stopped" ? "Stopped" : t.outcome.kind === "clarification_limit" ? "Question limit reached" : "Goal not met";
const describeWorld = (w: World) => [`Robot at (${w.robot.x}, ${w.robot.y}). Energy ${w.energy}.`,
  ...w.cubes.map(c => `${c.label} ${c.cell ? `at (${c.cell.x}, ${c.cell.y})` : "carried by the robot"}.`),
  ...w.docks.map(d => `${d.label} at (${d.cell.x}, ${d.cell.y}).`),
  ...Object.entries(w.zones).map(([id, cells]) => `${id}: ${cells.map(c => `(${c.x}, ${c.y})`).join(", ")}.`), ...equipmentNotes(w)].join(" ");
export function ComparisonPanel(p: Readonly<{
  source: ComparableTurn; pair?: Comparison | undefined; catalog: readonly CatalogModel[]; installed: readonly string[];
  runtime: RuntimeInfo | null; runtimeBuild: string; reduced: boolean;
  load: (id: string) => Promise<RuntimeInfo | null>; refreshRuntime: () => Promise<RuntimeInfo | null>;
  onClose: () => Promise<void>; onSave: (pair: Comparison) => Promise<void>;
  cancelLoad: () => Promise<void>;
  canSave: boolean;
}>) {
  const a = p.source;
  const [mode, setMode] = useState<ComparisonMode>(p.pair?.mode ?? "prompt");
  const [instruction, setInstruction] = useState(a.instruction);
  const [modelId, setModelId] = useState(a.model.id);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [pair, setPair] = useState<Comparison | null>(p.pair ?? null);
  const [side, setSide] = useState<"a" | "b">("a");
  const [index, setIndex] = useState(0), [playing, setPlaying] = useState(false);
  const [settled, setSettled] = useState<World>(a.startWorld);
  const [answer, setAnswer] = useState("");
  const [starting, setStarting] = useState(false), [transport, setTransport] = useState(false), [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null), [saved, setSaved] = useState(!!p.pair);
  const [saving, setSaving] = useState(false), [stopSignal, setStopSignal] = useState(0);
  const sent = useRef<string | null>(null), recorded = useRef(false), epoch = useRef(0);
  const flight = useRef<Promise<unknown> | null>(null), loadFlight = useRef<Promise<unknown> | null>(null);
  const timings = useRef<Generation[]>([]), used = useRef<{ model: CatalogModel; runtime: RuntimeInfo } | null>(null);
  const answerBox = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); return () => { epoch.current++; }; }, []);
  useEffect(() => { if (attempt?.phase === "clarifying") answerBox.current?.focus(); }, [attempt?.phase]);

  const running = !!attempt && (attempt.phase === "generating" || attempt.phase === "clarifying" || attempt.phase === "executing" || settled !== attempt.world);
  const busy = starting || transport || running || closing || saving;
  const selected = pair?.[side] ?? a;
  const frames = replayFrames(selected) ?? [];
  const world = attempt ? attempt.world : index === 0 ? selected.startWorld : frames[index - 1]?.world ?? selected.startWorld;

  useEffect(() => {
    if (!attempt) return;
    const pending = pendingRequest(attempt), info = used.current;
    if (!pending || !info || sent.current === pending.ticket.requestId) return;
    sent.current = pending.ticket.requestId;
    const current = epoch.current;
    setTransport(true);
    // A failed reply may have stopped the runtime; learn its actual state.
    const recheck = () => { void p.refreshRuntime().catch(() => {}); };
    const work = host.generate(info.runtime.sessionId, pending.request, pending.request.maxOutputTokens, pending.ticket.requestId).then(g => {
      if (g.status !== "ok") recheck();
      if (current !== epoch.current) return;
      timings.current.push(g);
      setAttempt(s => s && (g.status === "ok" ? reduce(s, { type: "reply", ticket: pending.ticket, raw: g.content })
        : g.status === "timeout" ? reduce(s, { type: "timeout", ticket: pending.ticket })
        : reduce(s, { type: "failure", ticket: pending.ticket, message: g.error ?? "Generation stopped." })));
    }).catch(e => { recheck(); if (current === epoch.current) setAttempt(s => s && reduce(s, { type: "failure", ticket: pending.ticket, message: String(e) })); })
      .finally(() => { setTransport(false); flight.current = null; });
    flight.current = work;
  }, [attempt]);
  useEffect(() => { if (attempt?.phase === "executing" && attempt.cursor === 0) setAttempt(s => s && reduce(s, { type: "advance" })); }, [attempt?.phase, attempt?.cursor]);

  const persist = async (result: Comparison) => {
    setSaving(true); setError(null);
    try { await p.onSave(result); setSaved(true); }
    catch (e) { setError(`${String(e)} This pair remains visible. Retry after resolving the storage problem.`); }
    finally { setSaving(false); }
  };
  useEffect(() => {
    const info = used.current;
    if (!attempt?.outcome || settled !== attempt.world || transport || closing || recorded.current || !info) return;
    recorded.current = true;
    const lesson = comparisonLesson(a), e = lesson.evaluator.evaluate(attempt.world, attempt.facts);
    const b = evidenceTurn({ ...attempt, outcome: attempt.outcome }, lesson, { id: uid(), sessionId: uid(), at: new Date().toISOString(),
      suppliedExchanges: a.transcript.length, model: { id: info.model.id, name: info.model.name, sha256: info.model.sha256, backend: info.runtime.backend,
        runtimeBuild: p.runtimeBuild, multiplier: info.model.multiplier }, settings: info.model.settings,
      score: e.met ? turnScore(attempt.turns, info.model.multiplier) : null,
      timings: timings.current.map(g => ({ ms: g.ms, firstTokenMs: g.firstTokenMs, completionTokens: g.completionTokens })) });
    if (!comparable(b)) { setError("The comparison could not be recorded."); return; }
    const result: Comparison = { id: uid(), at: b.at, mode, a, b };
    setPair(result); setSide("b"); setIndex(b.frames.length); setPlaying(false); setAttempt(null);
    // A runtime error describes the transport, not the model's reply; keep it
    // out of the five saved pairs unless the player chooses to save it.
    if (b.outcome.kind === "runtime_error") setError("B stopped with a model error, so this pair was not saved. Save it only to keep that error as the result.");
    else void persist(result);
  }, [attempt, settled, transport, closing]);

  const start = async () => {
    if (busy || !p.canSave || !instruction.trim()) return;
    const model = p.catalog.find(m => m.id === modelId);
    if (!model || !p.installed.includes(model.id)) { setError("Install this model from model management first."); return; }
    setError(null); setStarting(true);
    const current = ++epoch.current;
    const work = (async () => {
      // Ask the host: the runtime this panel last saw may have stopped since.
      const fresh = await p.refreshRuntime();
      const runtime = fresh?.modelId === model.id ? fresh : await p.load(model.id);
      if (current !== epoch.current) return;
      if (!runtime) throw Error("No model is ready. Return to the room to recover.");
      const mismatch = runMismatch(a, mode, model, runtime, p.runtimeBuild);
      if (mismatch) throw Error(mismatch);
      const next = startComparison(a, mode === "model" ? a.instruction : instruction, runtime.sessionId, uid());
      if (next.phase !== "generating") throw Error(next.notice ?? "The comparison request could not start.");
      used.current = { model, runtime }; timings.current = []; recorded.current = false;
      setPair(null); setSaved(false); setPlaying(false); setAttempt(next);
    })().catch(e => { if (current === epoch.current) setError(String(e)); }).finally(() => { setStarting(false); loadFlight.current = null; });
    loadFlight.current = work;
    await work;
  };
  const stop = () => { if (attempt?.pending) void host.cancelGeneration(attempt.pending.requestId); setAttempt(s => s && reduce(s, { type: "stop" })); setStopSignal(n => n + 1); };
  const close = async () => {
    if (closing || saving) return;
    setClosing(true); epoch.current++; stop();
    if (starting) await p.cancelLoad();
    await loadFlight.current; await flight.current;
    try { await p.onClose(); } catch (e) { setError(String(e)); setClosing(false); }
  };
  const onSettled = (w: World) => {
    setSettled(w);
    if (attempt) { if (attempt.phase === "executing" && w === attempt.world) setAttempt(s => s && reduce(s, { type: "advance" })); }
    else if (playing && w === world) { if (index < frames.length) setIndex(n => n === index ? n + 1 : n); else setPlaying(false); }
  };
  const switchSide = (s: "a" | "b") => { setSide(s); setIndex(0); setPlaying(false); };
  const reply = () => { if (answer.trim()) { setAttempt(s => s && reduce(s, { type: "answer", text: answer, requestId: uid() })); setAnswer(""); } };
  return <main className="comparison-panel">
    <div className="panel-heading"><div><h1 ref={heading} tabIndex={-1}>Compare one turn</h1><p>Same starting room, energy and session facts. Live progress and best scores stay as they were.</p></div>
      <button className="secondary" disabled={closing || saving} onClick={() => void close()}>{closing ? "Returning…" : "Back to the live room"}</button></div>
    {error && <p role="alert" className="error">{error}</p>}
    {!p.pair && !pair && <section className="comparison-form" aria-label="Comparison setup">
      <div className="speed" role="group" aria-label="Comparison type">
        <button className="segment" disabled={busy} aria-pressed={mode === "prompt"} onClick={() => { setMode("prompt"); setModelId(a.model.id); }}>Change wording</button>
        <button className="segment" disabled={busy} aria-pressed={mode === "model"} onClick={() => { setMode("model"); setInstruction(a.instruction); setModelId(p.catalog.find(m => m.id !== a.model.id && p.installed.includes(m.id))?.id ?? ""); }}>Change model</button>
      </div>
      <label className="field"><span className="label">{mode === "model" ? "Fixed instruction" : "New wording for B"}</span>
        <input value={instruction} maxLength={1000} readOnly={mode === "model"} disabled={busy} onChange={e => setInstruction(e.target.value)} /></label>
      <label className="select-field">Model for B<select value={modelId} disabled={busy || mode === "prompt"} onChange={e => setModelId(e.target.value)}>
        <option value="">Choose an installed model</option>{p.catalog.filter(m => p.installed.includes(m.id)).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <p>{mode === "prompt" ? "A’s model, backend and settings stay fixed." : "A’s words and supplied context stay fixed; model and its settings may differ."} One run is one observation.</p>
      <details><summary>Supplied clarification context ({a.transcript.length} exchanges)</summary>
        {a.transcript.length ? a.transcript.map((x, i) => <p key={i}>{x.question} → {x.answer}</p>) : <p>No previous question or answer is supplied.</p>}
        <p>These exchanges were supplied to A’s final request and are supplied to B’s first request. A new question can add an exchange; that difference will be shown.</p></details>
      {!p.canSave && <p>Five pairs are saved. Return to the room and delete a pair before starting another comparison.</p>}
      <button className="primary" disabled={busy || !p.canSave || !instruction.trim() || !modelId} onClick={() => void start()}>{starting ? "Loading model…" : "Run comparison B"}</button>
    </section>}
    {pair && <><div className="comparison-cards">{(["a", "b"] as const).map(s => { const t = pair[s], words = wording(t.instruction, pair[s === "a" ? "b" : "a"].instruction); return <article key={s} className={side === s ? "selected" : ""}>
      <h2>{s.toUpperCase()} · {t.model.name}</h2><p className="comparison-words">{words[0]}{words[1] && <mark>{words[1]}</mark>}{words[2]}</p>
      <p>{resultText(t)} · {t.frames.length} committed steps</p>
      <p className="fine">{t.model.backend} · All reply calls: {(t.timings.reduce((n, x) => n + x.ms, 0) / 1000).toFixed(1)} s · {t.transcript.length} answered exchanges</p>
      <details><summary>Configuration and exchanges</summary><pre>{JSON.stringify({ model: t.model, settings: t.settings, transcript: t.transcript, unanswered: t.unanswered, outcome: t.outcome }, null, 2)}</pre></details>
      <button className="secondary" aria-pressed={side === s} onClick={() => switchSide(s)}>Show {s.toUpperCase()}</button>
    </article>; })}</div>
      <p className="comparison-label">{pair.mode === "prompt" ? "Wording comparison" : "Model comparison"} · Matched starting request context.
        {extraExchanges(pair.a, pair.b) ? " Additional follow-up exchanges differed; this is an interactive outcome comparison." : " Supplied transcript stayed the same."}
        {saved ? " Saved on this computer." : " Not saved yet."}</p>
      {!saved && <button className="secondary" disabled={saving} onClick={() => void persist(pair)}>Save pair</button>}
    </>}
    <section className="comparison-room" aria-label="Comparison room"><RoomView world={world} animate={!!attempt || playing} mood={attempt?.phase === "generating" ? "waiting" : attempt?.phase === "clarifying" ? "questioning" : "idle"}
      speed={1} reducedMotion={p.reduced} bubble={attempt?.question?.question ?? null} stopSignal={stopSignal}
      summary={`Comparison ${side.toUpperCase()}. ${selected.goal} ${describeWorld(world)}`} onSettled={onSettled} /></section>
    {attempt?.phase === "clarifying" && <div className="prompt-row"><label className="field"><span>{attempt.question?.question}</span>
      <input ref={answerBox} value={answer} maxLength={1000} onChange={e => setAnswer(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) reply(); } }} /></label>
      <button className="primary" disabled={!answer.trim() || transport} onClick={reply}>Reply to B</button></div>}
    {attempt && <div className="controls" role="status"><span>{attempt.phase === "generating" ? "B is reading…" : attempt.phase === "clarifying" ? "B asked a new question." : "B is carrying out its plan…"}</span><button className="secondary" onClick={stop}>Stop B</button></div>}
    {!attempt && <div className="controls"><button className="secondary" disabled={frames.length === 0} onClick={() => {
      if (!playing) setIndex(playReplay({ record: selected, frames, index }, settled).index);
      setPlaying(x => !x);
    }}>{playing ? "Pause" : "Play recording"}</button>
      <button className="secondary" disabled={playing || settled !== world || index >= frames.length} onClick={() => setIndex(n => n + 1)}>Step</button>
      <button className="link" onClick={() => { setPlaying(false); setIndex(0); }}>Rewind</button><span>{index} / {frames.length} steps · Recording; no inference</span>
      {!p.pair && pair && <button className="secondary" disabled={busy} onClick={() => { setPair(null); setIndex(0); setSide("a"); }}>Try another comparison</button>}</div>}
  </main>;
}
