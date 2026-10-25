import { useEffect, useMemo, useRef, useState } from "react";
import { runPlan } from "../domain/world.ts";
import type { World } from "../domain/world.ts";
import { createFirstRoom, objectiveComplete, scriptedDelivery } from "../lessons/first-room.ts";
import type { Mood } from "../rendering/scene.ts";
import { RoomView } from "./RoomView.tsx";

// P2 visual proof: a scripted question and delivery in the styled room. No
// model runs; the question, answer chips and plans are pre-written.

type Phase = "ready" | "asking" | "playing" | "stopped" | "done";
const INSTRUCTION = "Bring the cube to the dock.";
const QUESTION = "Which cube: red A or blue B?";
const CHOICES = [
  { id: "cube-a", label: "Red cube A", tone: "red", letter: "A" },
  { id: "cube-b", label: "Blue cube B", tone: "blue", letter: "B" },
] as const;
const TONES = { red: ["#f25a52", "#dc3b36", "#b52b29"], blue: ["#5592f2", "#3070de", "#2457b5"] } as const;

function CubeIcon({ tone, letter, size }: { tone: keyof typeof TONES; letter: string; size: number }) {
  const [top, left, right] = TONES[tone];
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M20 4 36 12 20 20 4 12Z" fill={top} /><path d="M4 12 20 20 20 37 4 29Z" fill={left} />
    <path d="M20 20 36 12 36 29 20 37Z" fill={right} />
    <text x="12" y="30" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{letter}</text>
  </svg>;
}
function DockIcon({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <defs><pattern id="hazard" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="#f2c230" /><rect width="3" height="6" fill="#262a2e" /></pattern></defs>
    <rect x="3" y="3" width="34" height="34" rx="5" fill="url(#hazard)" stroke="#262a2e" strokeWidth="1.5" />
    <rect x="9" y="9" width="22" height="22" rx="4" fill="#46525c" />
    <rect x="13.5" y="15" width="13" height="10" rx="3.5" fill="#d3d9de" />
    <rect x="16.5" y="18" width="2.5" height="4" rx="1.2" fill="#46525c" /><rect x="21" y="18" width="2.5" height="4" rx="1.2" fill="#46525c" />
  </svg>;
}
const Icon = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
const PLAY = "M6 3.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L7.2 3.1A.8.8 0 0 0 6 3.8Z";
const STOP = "M5 4h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z";
const STEP = "M4 4.6v10.8a.7.7 0 0 0 1.1.6l8.2-5.4a.7.7 0 0 0 0-1.2L5.1 4A.7.7 0 0 0 4 4.6ZM14.5 4h1.8v12h-1.8Z";
const RESET = "M10 3a7 7 0 1 1-6.6 9.3l1.9-.6A5 5 0 1 0 6.5 6.4L8.6 8.5H3V2.9l2.1 2.1A7 7 0 0 1 10 3Z";

const where = (w: World, id: string): string => {
  const cube = w.cubes.find(c => c.id === id);
  return !cube ? "missing" : cube.cell ? `at (${cube.cell.x}, ${cube.cell.y})` : "carried by the robot";
};

export function App() {
  const initial = useMemo(createFirstRoom, []);
  const [choice, setChoice] = useState<string | null>(null);
  const plan = useMemo(() => choice ? scriptedDelivery(choice) : [], [choice]);
  const frames = useMemo(() => runPlan(initial, plan).frames, [initial, plan]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [position, setPosition] = useState(0); // committed microsteps
  const [shown, setShown] = useState(0); // microsteps the room has finished showing
  const [animate, setAnimate] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const [stopSignal, setStopSignal] = useState(0);
  const acted = useRef(false), primary = useRef<HTMLButtonElement>(null);

  const worldAt = (i: number): World => i === 0 ? initial : frames[i - 1]?.world ?? initial;
  const committed = worldAt(position), visible = worldAt(shown);
  const complete = objectiveComplete(visible);

  const onSettled = (w: World) => {
    const i = w === initial ? 0 : frames.findIndex(f => f.world === w) + 1;
    if (i >= 0 && (i > 0 || w === initial)) setShown(i);
  };

  // Playback commits the next microstep only once the previous one is shown.
  useEffect(() => {
    if (choice === null || shown !== position) return;
    if (position === frames.length && (phase === "playing" || phase === "stopped")) setPhase("done");
    else if (phase === "playing") { setAnimate(true); setPosition(position + 1); }
  }, [choice, phase, shown, position, frames.length]);

  // Keep keyboard focus when the activated control disappears or disables itself.
  useEffect(() => {
    if (!acted.current) return;
    const active = document.activeElement;
    if (active && active !== document.body && !(active instanceof HTMLButtonElement && active.disabled)) return;
    primary.current?.focus();
  }, [phase]);

  const act = (f: () => void) => () => { acted.current = true; f(); };
  const choose = (id: string) => act(() => { setChoice(id); setAnimate(true); setPosition(0); setShown(0); setPhase("playing"); });
  const stop = act(() => { setPhase("stopped"); setStopSignal(n => n + 1); });
  const step = act(() => { if (shown === position && position < frames.length) { setAnimate(true); setPosition(position + 1); } });
  const reset = act(() => { setChoice(null); setPhase("ready"); setAnimate(false); setPosition(0); });

  const answer = CHOICES.find(c => c.id === choice)?.label ?? "";
  const mood: Mood = phase === "asking" ? "questioning" : phase === "done" && complete ? "success" : "idle";
  const status = phase === "ready" ? "Ready. Play the scripted demo to watch a delivery."
    : phase === "asking" ? "The robot asks which cube you mean."
    : phase === "playing" ? `Delivering ${answer} to Dock 1.`
    : phase === "stopped" ? `Stopped after step ${shown} of ${frames.length}.`
    : complete ? "Goal met. Red cube A is on Dock 1." : "Goal not met. Blue cube B is on Dock 1; the goal needs Red cube A.";
  const detail = phase === "playing" || phase === "stopped" ? frames[shown - 1]?.description ?? null : null;
  const held = visible.cubes.find(c => c.id === visible.held)?.label;
  const summary = `First room. Robot at (${visible.robot.x}, ${visible.robot.y})${held ? `, carrying ${held}` : ""}. ` +
    `Red cube A ${where(visible, "cube-a")}. Blue cube B ${where(visible, "cube-b")}. Dock 1 at (4, 4).`;

  return <div className="app">
    <header className="topbar">
      <span className="brand">Tiny Robot</span>
      <span className="lesson">01 / The first room</span>
      <span className="badge">Visual proof · scripted, no AI model</span>
    </header>
    <main className="play">
      <section className="stage" aria-label="Room view">
        <RoomView world={committed} animate={animate} mood={mood} speed={speed} reducedMotion={reduced}
          bubble={phase === "asking" ? QUESTION : null} stopSignal={stopSignal} summary={summary} onSettled={onSettled} />
      </section>
      <aside className="goal-card" aria-labelledby="goal-title">
        <h2 id="goal-title">Goal</h2>
        <div className="goal-visual" aria-hidden="true">
          <CubeIcon tone="red" letter="A" size={64} /><span className="arrow">→</span><DockIcon size={60} />
        </div>
        <p className="goal-text">Red cube A → Dock 1</p>
        <div className={phase === "done" ? (complete ? "status met" : "status unmet") : "status"}>
          <p role="status">{status}</p>
          {detail && <p className="detail">{detail}</p>}
        </div>
        <dl className="facts">
          <div><dt>Energy</dt><dd>{visible.energy} / 40</dd></div>
          <div><dt>Step</dt><dd>{choice ? `${shown} of ${frames.length}` : "–"}</dd></div>
        </dl>
      </aside>
      <section className="command" aria-label="Instruction and controls">
        {phase === "ready" && <>
          <div className="prompt-row">
            <div className="instruction"><span className="label">Scripted instruction</span><q>{INSTRUCTION}</q></div>
            <button ref={primary} className="primary" onClick={act(() => setPhase("asking"))}><Icon d={PLAY} />Play demo</button>
          </div>
          <p className="hint">A pre-written demo of the room and its motion. No AI model runs yet.</p>
        </>}
        {phase === "asking" && <>
          <div className="prompt-row">
            <div className="instruction"><span className="label">Robot asks · scripted</span><p className="question">{QUESTION}</p></div>
            <button className="secondary" onClick={reset}><Icon d={RESET} />Reset</button>
          </div>
          <div className="chips" role="group" aria-label="Answer the robot">
            {CHOICES.map((c, i) => <button key={c.id} ref={i === 0 ? primary : undefined} className="chip" onClick={choose(c.id)}>
              <CubeIcon tone={c.tone} letter={c.letter} size={28} />{c.label}</button>)}
          </div>
        </>}
        {(phase === "playing" || phase === "stopped" || phase === "done") && <div className="prompt-row">
          <div className="instruction"><span className="label">Scripted instruction</span><q>{INSTRUCTION}</q>
            <span className="answer">Answer: {answer}</span></div>
          <div className="controls">
            {phase === "playing"
              ? <button ref={primary} className="primary" onClick={stop}><Icon d={STOP} />Stop</button>
              : <button ref={phase === "stopped" ? primary : undefined} className="primary" disabled={phase === "done"}
                  onClick={act(() => setPhase("playing"))}><Icon d={PLAY} />Play</button>}
            <button className="secondary" disabled={phase !== "stopped"} onClick={step}><Icon d={STEP} />Step</button>
            <div className="speed" role="group" aria-label="Playback speed">
              {[1, 2].map(n => <button key={n} className="segment" aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>)}
            </div>
            <button ref={phase === "done" ? primary : undefined} className="secondary" onClick={reset}><Icon d={RESET} />Reset</button>
          </div>
        </div>}
      </section>
    </main>
    <section className="details" aria-label="Room details">
      <div><h2>In the room</h2><ul>
        <li>Robot: ({visible.robot.x}, {visible.robot.y}) · {held ? `carrying ${held}` : "empty hands"}</li>
        <li>Red cube A: {where(visible, "cube-a")}</li>
        <li>Blue cube B: {where(visible, "cube-b")}</li>
        <li>Dock 1: (4, 4)</li>
      </ul></div>
      <div><h2>Scripted plan</h2>{plan.length === 0 ? <p>Answer the robot's question to load a plan.</p>
        : <ol>{plan.map((a, i) => <li key={i}><code>{a.kind}</code> {"targetId" in a ? a.targetId : "objectId" in a ? a.objectId : a.destinationId}</li>)}</ol>}</div>
      <div><h2>About this proof</h2>
        <p>The room, robot and motion are original code-drawn art for review against the selected direction. The simulator
          decides every move; the renderer only animates committed steps. Stop finishes the current step instantly.</p>
        <label className="toggle"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} />Reduce motion</label>
      </div>
    </section>
  </div>;
}
