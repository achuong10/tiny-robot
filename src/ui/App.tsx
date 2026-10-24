import { useMemo, useState } from "react";
import { runPlan, sameCell } from "../domain/world.ts";
import type { World } from "../domain/world.ts";
import { createFirstRoom, deliveryFixture, objectiveComplete } from "../lessons/first-room.ts";

function Room({ world }: { world: World }) {
  const tiles = Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) }));
  return <svg className="room" viewBox="0 0 650 470" role="img" aria-labelledby="room-title room-description">
    <title id="room-title">First room fixture</title>
    <desc id="room-description">A six by six room with a robot, two labeled cubes and Dock 1. Current positions are listed below.</desc>
    <g transform="translate(325 75)">
      {tiles.map(cell => {
        const x = (cell.x - cell.y) * 45, y = (cell.x + cell.y) * 26;
        const cube = world.cubes.find(c => c.cell && sameCell(c.cell, cell));
        const dock = world.docks.find(d => sameCell(d.cell, cell));
        const robot = sameCell(world.robot, cell);
        return <g key={cell.x + "," + cell.y} transform={`translate(${x} ${y})`}>
          <path d="M0 0 45 26 0 52 -45 26Z" fill={dock ? "#b6c8af" : (cell.x + cell.y) % 2 ? "#eadfcc" : "#f2e8d8"} stroke="#c7baa4" />
          {dock && <text y="33" textAnchor="middle" className="dock-label">D1</text>}
          {cube && <g transform="translate(0 -8)">
            <path d="M0 0 23 13 0 26 -23 13Z" fill={cube.id === "cube-a" ? "#d98173" : "#82adce"} />
            <path d="M-23 13 0 26 0 52 -23 39Z" fill={cube.id === "cube-a" ? "#a84e42" : "#39769b"} />
            <path d="M0 26 23 13 23 39 0 52Z" fill={cube.id === "cube-a" ? "#c66556" : "#5595bd"} />
            <text y="38" x="10" textAnchor="middle" className="cube-label">{cube.id === "cube-a" ? "A" : "B"}</text>
          </g>}
          {robot && <g transform="translate(0 -32)">
            <ellipse cy="60" rx="22" ry="9" fill="#203c32" opacity=".14" />
            <rect x="-22" y="12" width="44" height="48" rx="17" fill="#fffdf6" stroke="#b9c4b5" />
            <rect x="-17" y="18" width="34" height="20" rx="8" fill="#203c32" />
            <circle cx="-7" cy="27" r="3.5" fill="#c0efe1" /><circle cx="7" cy="27" r="3.5" fill="#c0efe1" />
            {world.held && <rect x="15" y="39" width="15" height="15" rx="3" fill="#c66556" />}
          </g>}
        </g>;
      })}
    </g>
  </svg>;
}

export function App() {
  const initial = useMemo(createFirstRoom, []);
  const result = useMemo(() => runPlan(initial, deliveryFixture), [initial]);
  const [position, setPosition] = useState(0);
  const current = position === 0 ? initial : result.frames[position - 1]?.world ?? initial;
  const complete = objectiveComplete(current);
  const description = position === 0 ? "Ready to inspect the room." : result.frames[position - 1]?.description ?? "";
  const atEnd = position === result.frames.length;
  return <main>
    <header><a className="brand" href="#room">Tiny Robot<span>Small instructions. Visible results.</span></a>
      <span className="badge">P0 · Scripted fixture</span></header>
    <div className="intro"><p className="eyebrow">01 / THE FIRST ROOM</p><h1>A little room to begin with.</h1>
      <p>This scaffold checks the game rules. The delivery is scripted; no AI model is connected.</p></div>
    <section className="workspace" aria-label="First room demonstration">
      <div className="scene" id="room"><Room world={current} />
        <div className="scene-meta"><span>Illustrative scaffold art</span><span>Energy: {current.energy} / 40</span></div>
      </div>
      <aside className="goal">
        <p className="eyebrow">YOUR GOAL</p><h2>Red cube A<br />to Dock 1.</h2>
        <p>Each move costs one energy unit. Pickup and placement cost one each.</p>
        <div className={complete ? "status complete" : "status"} role="status" aria-live="polite">
          <strong>{complete ? "Delivery complete" : atEnd ? "Attempt ended" : "Room ready"}</strong><span>{description}</span>
        </div>
        <div className="actions"><button disabled={atEnd} onClick={() => setPosition(result.frames.length)}>Run fixture</button>
          <button className="secondary" disabled={atEnd} onClick={() => setPosition(p => Math.min(p + 1, result.frames.length))}>Step</button>
          <button className="text-button" disabled={position === 0} onClick={() => setPosition(0)}>Reset room</button></div>
        <p className="small">Run shows the scripted result immediately. Step inspects each recorded transition.</p>
        {result.error && <p role="alert">{result.error}</p>}
      </aside>
    </section>
    <section className="details" aria-label="Room state">
      <div><h2>In the room</h2><ul>
        <li>Robot: ({current.robot.x}, {current.robot.y}){current.held ? " · carrying " + current.held : " · empty hands"}</li>
        {current.cubes.map(c => <li key={c.id}>{c.label}: {c.cell ? `(${c.cell.x}, ${c.cell.y})` : "carried"}</li>)}
        <li>Dock 1: (4, 4)</li>
      </ul></div>
      <details><summary>View the scripted action plan</summary><ol>{deliveryFixture.map((a, i) =>
        <li key={i}><code>{a.kind}</code> {"targetId" in a ? a.targetId : "objectId" in a ? a.objectId : a.destinationId}</li>)}</ol></details>
    </section>
    <footer>Local by design. Real model behavior and the selected final artwork come in later proofs.</footer>
  </main>;
}

