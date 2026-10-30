import { useEffect, useRef, useState } from "react";
import { Application } from "pixi.js";
import type { World } from "../domain/world.ts";
import { layoutKey } from "../rendering/motion.ts";
import { RoomScene } from "../rendering/scene.ts";
import type { Mood } from "../rendering/scene.ts";

type Props = Readonly<{
  world: World; animate: boolean; mood: Mood; speed: number; reducedMotion: boolean;
  bubble: string | null; stopSignal: number; summary: string; onSettled: (world: World) => void;
}>;

// React boundary around the Pixi scene. Props change only at interaction and
// action boundaries; the scene animates between them and reports when the
// committed world is fully shown. A world with a different layout (another
// lesson, or a replay of one) rebuilds the scene; callbacks from a replaced
// scene are dropped.
export function RoomView(props: Props) {
  const host = useRef<HTMLDivElement>(null), bubble = useRef<HTMLParagraphElement>(null);
  const scene = useRef<RoomScene | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [failed, setFailed] = useState(false), [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const layout = layoutKey(props.world);

  const placeBubble = () => {
    const s = scene.current, el = bubble.current;
    if (!s || !el) return;
    const p = s.headPoint();
    el.style.left = `${p.x}px`; el.style.top = `${p.y - 10}px`;
  };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false, observer: ResizeObserver | null = null;
    setReady(false);
    const app = new Application();
    app.init({ backgroundAlpha: 0, antialias: true, autoDensity: true, preference: "webgl",
      resolution: Math.min(window.devicePixelRatio || 1, 2), width: el.clientWidth || 800, height: el.clientHeight || 500 })
      .then(() => {
        if (disposed) { app.destroy(true, { children: true }); return; }
        app.canvas.setAttribute("aria-hidden", "true");
        el.prepend(app.canvas);
        const s = new RoomScene(app, latest.current.world);
        s.setOptions(latest.current.reducedMotion, latest.current.speed);
        s.setMood(latest.current.mood);
        scene.current = s;
        setReady(true);
        const fit = () => { app.renderer.resize(el.clientWidth, el.clientHeight); s.layout(el.clientWidth, el.clientHeight); placeBubble(); };
        fit();
        observer = new ResizeObserver(fit);
        observer.observe(el);
      })
      .catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      observer?.disconnect();
      if (scene.current) { scene.current.destroy(); scene.current = null; app.destroy(true, { children: true }); }
    };
  }, [attempt, layout]);

  useEffect(() => {
    const s = scene.current, world = props.world;
    // Loading is not a displayed frame. Re-run after initialization even if
    // the world stayed unchanged, so replay starts at its actual first step.
    if (failed) { props.onSettled(world); return; } // the text fallback is visible
    if (!ready || !s) return;
    s.present(world, props.animate, () => { if (scene.current === s) latest.current.onSettled(world); });
  }, [props.world, ready, failed]);

  useEffect(() => { scene.current?.setMood(props.mood); }, [props.mood]);
  useEffect(() => { scene.current?.setOptions(props.reducedMotion, props.speed); }, [props.reducedMotion, props.speed]);
  useEffect(() => { if (props.stopSignal > 0) scene.current?.snap(); }, [props.stopSignal]);
  useEffect(placeBubble, [props.bubble]);

  if (failed) return <div className="room-view room-failed" role="alert">
    <p>The room view could not start.</p>
    <p>{props.summary}</p>
    <button className="secondary" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button>
  </div>;
  return <div className="room-view" ref={host} role="img" aria-label={props.summary}>
    {!ready && <p className="room-loading">Preparing the room…</p>}
    {props.bubble && <p className="bubble" ref={bubble}>{props.bubble}</p>}
  </div>;
}
