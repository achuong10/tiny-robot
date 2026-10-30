import type { World } from "../domain/world.ts";
import { cubeOn, executionProblem, outcomeFeedback } from "./lesson.ts";
import type { DeliveryTarget, Lesson } from "./lesson.ts";

const c = (x: number, y: number) => ({ x, y });
function gateRoom(energy: number, third = true): World {
  return { size: 6, robot: c(0, 1), held: null, energy,
    cubes: [{ id: "cube-a", label: "Red cube A", cell: c(1, 1) }, { id: "cube-b", label: "Blue cube B", cell: c(1, 4) },
      ...(third ? [{ id: "cube-c", label: "Yellow cube C", cell: c(1, 5) }] : [])],
    docks: [{ id: "dock-1", label: "Dock 1", cell: c(5, 1) }, { id: "dock-2", label: "Dock 2", cell: c(5, 4) },
      { id: "dock-3", label: "Dock 3", cell: c(0, 4) }],
    walls: [0, 1, 3, 4, 5].map(y => c(3, y)), zones: {},
    gates: [{ id: "gate-1", label: "Gate 1", cell: c(3, 2), plateId: "dock-3" }] };
}
function poweredRoom(energy: number, heavy = false): World {
  const w = gateRoom(energy);
  return { ...w, cubes: w.cubes.map(cube => cube.id === "cube-b" ? { ...cube, cell: c(0, 4) }
    : cube.id === "cube-a" && heavy ? { ...cube, moveCost: 2 } : cube),
    docks: [...w.docks, { id: "dock-4", label: "Dock 4", cell: c(0, 0), charge: { amount: heavy ? 28 : 20, uses: 1 } }] };
}
function relayRoom(energy: number, heavy = false, swap = false): World {
  return { size: 6, robot: c(0, 1), held: null, energy,
    cubes: [{ id: "cube-a", label: "Red cube A", cell: c(1, 1), ...(heavy ? { moveCost: 2 as const } : {}) },
      { id: "cube-b", label: "Blue cube B", cell: swap ? c(0, 5) : c(0, 4) },
      { id: "cube-c", label: "Yellow cube C", cell: swap ? c(3, 5) : c(1, 5) }],
    docks: [{ id: "dock-1", label: "Dock 1", cell: c(5, 1) },
      { id: "dock-3", label: "Dock 3", cell: c(0, 5) }, { id: "dock-4", label: "Dock 4", cell: c(3, 5) },
      { id: "dock-5", label: "Dock 5", cell: swap ? c(0, 0) : c(3, 0), charge: { amount: swap ? 40 : 24, uses: 1 } },
      ...(swap ? [{ id: "dock-6", label: "Dock 6", cell: c(1, 5) },
        { id: "dock-7", label: "Dock 7", cell: c(3, 0), charge: { amount: 8, uses: 1 } }] : [])],
    walls: [...[0, 1, 3, 4, 5].map(y => c(2, y)), ...[0, 1, 2, 4, 5].map(y => c(4, y))], zones: {},
    gates: [{ id: "gate-1", label: "Gate 1", cell: c(2, 2), plateId: "dock-3" },
      { id: "gate-2", label: "Gate 2", cell: c(4, 3), plateId: "dock-4" }] };
}

const first: readonly DeliveryTarget[] = [{ cubeId: "cube-a", dockId: "dock-1" }, { cubeId: "cube-b", dockId: "dock-3" }];
const pair = [...first, { cubeId: "cube-c", dockId: "dock-2" }];
const handoff = [{ cubeId: "cube-a", dockId: "dock-1" }, { cubeId: "cube-b", dockId: "dock-2" }, { cubeId: "cube-c", dockId: "dock-3" }];
const relay = [...first, { cubeId: "cube-c", dockId: "dock-4" }];
const swapped = [{ cubeId: "cube-a", dockId: "dock-1" }, { cubeId: "cube-b", dockId: "dock-4" }, { cubeId: "cube-c", dockId: "dock-3" }];
type Spec = Readonly<{ id: string; title: string; goal: string; hint: string; create: () => World;
  targets: readonly DeliveryTarget[]; charges?: readonly string[]; reserve?: number; avoid?: readonly string[]; emptyDocks?: readonly string[] }>;
const specs: readonly Spec[] = [
  { id: "power-the-gate", title: "Power the gate", targets: first, create: () => gateRoom(24, false),
    goal: "Put B on pressure-plate Dock 3 to open Gate 1, then deliver A to Dock 1. B must finish on Dock 3.",
    hint: "Place B on Dock 3 before moving A through the gate. Gates stay open only while their plates hold a cube." },
  { id: "keep-power", title: "Keep the gate powered", targets: pair, create: () => ({ ...gateRoom(40), zones: {
    "marked-strip": [0, 1, 3, 4].map(y => c(2, y)) } }), avoid: ["marked-strip"],
    goal: "Finish A on Dock 1, C on Dock 2, and B on pressure-plate Dock 3. Never enter marked-strip. Keep the gate powered for both deliveries.",
    hint: "B powers the gate; leave it parked while A and C cross. Repeat marked-strip avoidance on every move." },
  { id: "plate-handoff", title: "Hand off gate power", targets: handoff,
    create: () => { const w = gateRoom(65); return { ...w, cubes: w.cubes.map(cube => cube.id === "cube-c" ? { ...cube, cell: c(5, 5) } : cube),
      docks: [...w.docks, { id: "dock-4", label: "Dock 4", cell: c(0, 5) }, { id: "dock-5", label: "Dock 5", cell: c(0, 0) }] }; },
    goal: "Finish A on Dock 1, B on Dock 2, C on pressure-plate Dock 3. C starts beyond the closed gate. Use spare Docks 4 and 5 to hand gate power from B to C.",
    hint: "B to 3; A to 1; bring C back to 4; park B on 5; C to 3; then B to 2. Split stages across turns." },
  { id: "charging-stop", title: "Plan a charging stop", targets: pair, charges: ["dock-4"], create: () => poweredRoom(18),
    goal: "Deliver A to Dock 1 and C to Dock 2; keep B on pressure-plate Dock 3. Use charger Dock 4 once before finishing. Placing a cube there adds 20 energy; it has one charge.",
    hint: "Place C on Dock 4 to recharge, deliver A, then retrieve C for Dock 2. Walking to the charger alone does not recharge." },
  { id: "heavy-freight", title: "Carry heavy freight", targets: pair, charges: ["dock-4"], reserve: 2, create: () => poweredRoom(14, true),
    goal: "A is heavy: each step carrying it costs 2 energy. Finish A on Dock 1, C on Dock 2, B on Dock 3. Use charger Dock 4 and keep at least 2 energy.",
    hint: "Charge with C first, then deliver heavy A without extra carrying trips, and finally deliver C. Empty-handed steps still cost 1." },
  { id: "two-charging-stops", title: "Chain charging stops", targets: pair, charges: ["dock-4", "dock-5"],
    create: () => { const w = poweredRoom(9, true); return { ...w, docks: [...w.docks.map(d => d.charge ? { ...d, charge: { amount: 18, uses: 1 } } : d),
      { id: "dock-5", label: "Dock 5", cell: c(5, 5), charge: { amount: 18, uses: 1 } }] }; },
    goal: "Use both one-charge stations, Docks 4 and 5. Finish heavy A on Dock 1, C on Dock 2, B on Dock 3. Budget the whole trip; a spent station cannot refill again.",
    hint: "Carry A to charger 4, then charger 5, then Dock 1. Retrieve A with a pickup each time. Finish C on Dock 2." },
  { id: "two-gate-relay", title: "Build a two-gate relay", targets: relay, charges: ["dock-5"], create: () => relayRoom(24),
    goal: "Power Gate 1 with B on Dock 3 and Gate 2 with C on Dock 4. Use charger Dock 5, then finish A on Dock 1 beyond both gates. Both plates must remain powered.",
    hint: "B to 3 opens the first gate; C to 4 opens the second. Charge A at 5, then retrieve it for Dock 1." },
  { id: "heavy-relay", title: "Budget a heavy relay", targets: relay, charges: ["dock-5"], reserve: 4, avoid: ["quiet-patch"],
    create: () => ({ ...relayRoom(28, true), docks: relayRoom(28, true).docks.map(d => d.charge ? { ...d, charge: { amount: 16, uses: 1 } } : d), zones: { "quiet-patch": [c(1, 3)] } }),
    goal: "Finish heavy A on Dock 1, B on plate 3, C on plate 4. Use charger 5, keep 4 energy, and never enter quiet-patch, even during setup.",
    hint: "Establish both plates before moving A to charger 5. Keep avoidance explicit and count heavy carrying steps at 2 energy." },
  { id: "relay-reassignment", title: "Reassign the relay", targets: swapped, charges: ["dock-5", "dock-7"], emptyDocks: ["dock-6"], reserve: 4, create: () => relayRoom(18, true, true),
    goal: "Swap the plate operators: C must finish on Dock 3 and B on Dock 4. Deliver heavy A to Dock 1. Use both chargers 5 and 7, leave buffer 6 empty, and keep at least 4 energy.",
    hint: "C to charger 5; B to buffer 6; C to plate 3; B to plate 4; A to charger 7; then A to 1. Never remove the only powered plate before staging its replacement." },
  { id: "master-the-workshop", title: "Master the workshop", targets: swapped, charges: ["dock-5", "dock-7"], emptyDocks: ["dock-6"], reserve: 6,
    avoid: ["marked-strip", "quiet-patch"],
    create: () => ({ ...relayRoom(24, true, true), zones: { "marked-strip": [c(1, 0)], "quiet-patch": [c(0, 3)] } }),
    goal: "Final manifest: C powers plate 3, B powers plate 4, heavy A goes to Dock 1. Use both finite chargers 5 and 7; leave buffer 6 empty. Never enter marked-strip or quiet-patch. Finish with at least 6 energy.",
    hint: "Stage C on charger 5, B on buffer 6, C on 3, B on 4, A on charger 7, then A on 1. Preserve both route restrictions and the energy reserve across every turn." },
];

export const MECHANICS_LESSONS: readonly Lesson[] = specs.map((spec, i): Lesson => {
  const evaluate: Lesson["evaluator"]["evaluate"] = (world, facts) => {
    const delivered = spec.targets.every(t => cubeOn(world, t.cubeId, t.dockId));
    const route = spec.avoid ? spec.avoid.some(id => facts.enteredZoneIds.includes(id)) ? "missed" : "kept" : null;
    const charged = (spec.charges ?? []).every(id => world.docks.find(d => d.id === id)?.charge?.uses === 0);
    const buffersEmpty = (spec.emptyDocks ?? []).every(id => !world.cubes.some(c => cubeOn(world, c.id, id)));
    return { delivered, route, asked: facts.asked, met: delivered && route !== "missed" && charged && buffersEmpty && world.energy >= (spec.reserve ?? 0) };
  };
  return { info: { id: spec.id, version: 1, number: i + 21, title: spec.title, goal: spec.goal,
    suggestion: "Complete the deliveries using the workshop equipment.", create: spec.create, goalDeliveries: spec.targets,
    zoneDescriptions: Object.fromEntries((spec.avoid ?? []).map(id => [id, "A painted, traversable area of floor."])) },
    evaluator: { id: `${spec.id}-objective`, version: 1, card: null, evaluate },
    feedback: (s, e) => {
      if (!s.outcome) return null;
      if (s.outcome.kind !== "executed") return outcomeFeedback(s, s.outcome);
      const problem = executionProblem(s, s.outcome);
      if (e.met) return { result: `All deliveries and equipment requirements met. ${s.world.energy} energy remaining.`, problem, next: null };
      const pending = spec.targets.filter(t => !cubeOn(s.world, t.cubeId, t.dockId));
      const uncharged = (spec.charges ?? []).filter(id => s.world.docks.find(d => d.id === id)?.charge?.uses !== 0);
      const result = `${spec.targets.length - pending.length} of ${spec.targets.length} final deliveries complete. ${pending.map(t => `${t.cubeId} still needs ${t.dockId}.`).join(" ")}${uncharged.length ? ` Required charging stops still unused: ${uncharged.join(", ")}.` : ""}`;
      if (e.route === "missed") return { result: `${result} A restricted zone was entered.`, problem, next: "Reset: route violations persist across turns. Include every restriction on every move." };
      if (s.world.energy < (spec.reserve ?? 1) || s.outcome.error === "Out of energy.") return { result: `${result} Energy is ${s.world.energy}${spec.reserve ? `; at least ${spec.reserve} is required at the finish` : ""}.`, problem,
        next: `Reset if no charged dock is reachable with enough energy to place. ${spec.hint}` };
      return { result, problem, next: `${spec.hint} Your next turn continues from this room. When retrieving a parked cube, explicitly pick it up before carrying it onward.` };
    } };
});
