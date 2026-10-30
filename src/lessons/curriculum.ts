import type { Cell, World } from "../domain/world.ts";
import { cubeOn, executionProblem, outcomeFeedback } from "./lesson.ts";
import type { DeliveryTarget, Lesson } from "./lesson.ts";
import { createDeliveryRoom } from "./advanced.ts";

// Private curriculum data. Only observe() may expose room state to a model;
// assignments, reserves, goals and coaching text are player/evaluator data.
export const RESTRICTED_ZONES = ["marked-strip", "quiet-patch"] as const;
const zones = {
  "marked-strip": [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }],
  "quiet-patch": [{ x: 4, y: 2 }, { x: 4, y: 3 }],
};
const descriptions = {
  "marked-strip": "A long painted floor strip, not a wall.",
  "quiet-patch": "A separate patch of painted floor, not a wall.",
};
const pair: readonly DeliveryTarget[] = [{ cubeId: "cube-a", dockId: "dock-2" }, { cubeId: "cube-b", dockId: "dock-1" }];
const triple: readonly DeliveryTarget[] = [...pair, { cubeId: "cube-c", dockId: "dock-3" }];
const rotation: readonly DeliveryTarget[] = [{ cubeId: "cube-a", dockId: "dock-2" }, { cubeId: "cube-b", dockId: "dock-3" }, { cubeId: "cube-c", dockId: "dock-1" }];
const reverse: readonly DeliveryTarget[] = [{ cubeId: "cube-a", dockId: "dock-3" }, { cubeId: "cube-b", dockId: "dock-1" }, { cubeId: "cube-c", dockId: "dock-2" }];
const divider: readonly Cell[] = [1, 2, 3, 4].map(y => ({ x: 3, y }));

function pairRoom(energy: number): World { return { ...createDeliveryRoom(), energy, zones }; }
function swapRoom(energy: number, restricted = true): World {
  const w = pairRoom(energy);
  return { ...w, robot: { x: 4, y: 1 }, zones: restricted ? zones : {},
    cubes: w.cubes.map((c, i) => ({ ...c, cell: w.docks[i]!.cell })),
    docks: [...w.docks, { id: "dock-3", label: "Dock 3", cell: { x: 0, y: 5 } }] };
}
function tripleRoom(energy: number): World {
  return { size: 6, robot: { x: 0, y: 0 }, held: null, energy,
    cubes: [
      { id: "cube-a", label: "Red cube A", cell: { x: 1, y: 1 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 1, y: 3 } },
      { id: "cube-c", label: "Yellow cube C", cell: { x: 1, y: 5 } },
    ],
    docks: [1, 3, 5].map((y, i) => ({ id: `dock-${i + 1}`, label: `Dock ${i + 1}`, cell: { x: 5, y } })),
    walls: [], zones };
}
function cycleRoom(energy: number, restricted = false): World {
  const w = tripleRoom(energy);
  return { ...w, robot: { x: 4, y: 0 }, zones: restricted ? zones : {},
    cubes: w.cubes.map((c, i) => ({ ...c, cell: w.docks[i]!.cell })),
    docks: [...w.docks, { id: "dock-4", label: "Dock 4", cell: { x: 0, y: 5 } }] };
}

type Spec = Readonly<{
  number: number; id: string; title: string; goal: string; hint: string;
  create: () => World; targets: readonly DeliveryTarget[];
  avoid?: readonly string[]; reserve?: number; emptyDock?: string; privateMapping?: boolean;
}>;
const avoidBoth = "Never enter marked-strip or quiet-patch, including during staging moves.";
const both = "Finish with Red cube A on Dock 2 and Blue cube B on Dock 1.";
const three = `${both} Yellow cube C must finish on Dock 3.`;
const rotate = "Rotate the docked cubes: A to Dock 2, B to Dock 3, C to Dock 1. Dock 4 is temporary parking and must finish empty.";
const reverseRule = "Dispatch manifest: red is outbound for Dock 3; blue is a return for Dock 1; yellow is inspection for Dock 2.";

const specs: readonly Spec[] = [
  { number: 7, id: "two-restrictions", title: "Carry every constraint", targets: pair, avoid: RESTRICTED_ZONES,
    goal: `${both} ${avoidBoth}`, create: () => pairRoom(30),
    hint: "Include both restricted zone IDs on every movement, even the trip to the next cube." },
  { number: 8, id: "energy-reserve", title: "Leave a reserve", targets: pair, avoid: RESTRICTED_ZONES, reserve: 4,
    goal: `${both} ${avoidBoth} Finish with at least 4 energy remaining out of 28.`, create: () => pairRoom(28),
    hint: "A reserve is part of the goal. Try A first, then B, without extra trips." },
  { number: 9, id: "occupied-destination", title: "Clear the destination", targets: pair, avoid: RESTRICTED_ZONES,
    goal: `${both} Blue cube B starts on Dock 2, blocking A's destination. ${avoidBoth}`,
    create: () => { const w = pairRoom(36); return { ...w, cubes: w.cubes.map(c => c.id === "cube-b" ? { ...c, cell: w.docks[1]!.cell } : c) }; },
    hint: "Move B to its own destination before trying to place A. A dock holds one cube." },
  { number: 10, id: "buffer-swap", title: "Make temporary space", targets: pair, avoid: RESTRICTED_ZONES, emptyDock: "dock-3",
    goal: `${both} The cubes start on each other's destinations. Use Dock 3 as temporary parking; finish with it empty. ${avoidBoth}`,
    create: () => swapRoom(40), hint: "Park one cube on Dock 3, deliver the other, then retrieve the parked cube. You can split the work across turns." },
  { number: 11, id: "three-deliveries", title: "Track three assignments", targets: triple, avoid: RESTRICTED_ZONES,
    goal: `${three} ${avoidBoth}`, create: () => tripleRoom(50),
    hint: "Name all three assignments and both restrictions. Finish any remaining deliveries in later turns." },
  { number: 12, id: "dispatch-manifest", title: "Translate the manifest", targets: reverse, avoid: RESTRICTED_ZONES, privateMapping: true,
    goal: `${reverseRule} Deliver all three according to this private manifest. ${avoidBoth}`, create: () => tripleRoom(50),
    hint: "The robot cannot see your manifest. Translate each category into a cube ID and dock, or supply the whole rule." },
  { number: 13, id: "preserve-progress", title: "Preserve finished work", targets: triple, avoid: RESTRICTED_ZONES, reserve: 6,
    goal: `${three} C is already correctly parked. ${avoidBoth} Finish with at least 6 of 31 energy remaining.`,
    create: () => { const w = tripleRoom(31); return { ...w, cubes: w.cubes.map(c => c.id === "cube-c" ? { ...c, cell: w.docks[2]!.cell } : c) }; },
    hint: "Start from the current room. C is already on its destination; spending energy on it may waste your reserve." },
  { number: 14, id: "blocked-aisle", title: "Unblock the aisle", targets: triple, avoid: RESTRICTED_ZONES, emptyDock: "dock-4",
    goal: `${three} C blocks the only opening in the divider. Use Dock 4 to clear the opening, then deliver C too; finish with Dock 4 empty. ${avoidBoth}`,
    create: () => { const w = tripleRoom(54); return { ...w, robot: { x: 0, y: 3 }, walls: [0, 1, 2, 3, 4].map(y => ({ x: 3, y })),
      cubes: w.cubes.map(c => c.id === "cube-c" ? { ...c, cell: { x: 3, y: 5 } } : c),
      docks: [...w.docks, { id: "dock-4", label: "Dock 4", cell: { x: 0, y: 5 } }] }; },
    hint: "Park C on Dock 4 first, then deliver B before A so the newly placed cubes do not block the narrow route. Keep the final assignments and both restrictions explicit on later turns." },
  { number: 15, id: "three-way-rotation", title: "Break a three-way cycle", targets: rotation, emptyDock: "dock-4",
    goal: `${rotate} Each destination starts occupied. Plan staging before delivery; use multiple turns when needed.`,
    create: () => cycleRoom(50), hint: "Park A on Dock 4, then deliver C, B and finally A. A temporary placement is not a final delivery." },
  { number: 16, id: "loaded-handoff", title: "Continue while carrying", targets: rotation, emptyDock: "dock-4",
    goal: `${rotate} The robot starts holding A, and a divider separates Dock 4 from the other docks. Continue from this state.`,
    create: () => { const w = cycleRoom(42); return { ...w, robot: { x: 4, y: 1 }, held: "cube-a", walls: divider,
      cubes: w.cubes.map(c => c.id === "cube-a" ? { ...c, cell: null } : c) }; },
    hint: "A is already held. Stage it without another pickup, then finish the cycle across turns." },
  { number: 17, id: "restricted-rotation", title: "Route every stage", targets: rotation, avoid: RESTRICTED_ZONES, emptyDock: "dock-4",
    goal: `${rotate} ${avoidBoth} Restrictions apply on every turn, including both trips to Dock 4.`,
    create: () => cycleRoom(50, true), hint: "A to Dock 4, C to Dock 1, B to Dock 3, A to Dock 2. Preserve both restrictions on every stage." },
  { number: 18, id: "rotation-reserve", title: "Budget the whole job", targets: rotation, avoid: RESTRICTED_ZONES, reserve: 4, emptyDock: "dock-4",
    goal: `${rotate} ${avoidBoth} Finish with at least 4 of 49 energy remaining.`, create: () => cycleRoom(49, true),
    hint: "Budget the return trip for the staged cube too. Avoid redundant moves and repeat the restrictions on follow-ups." },
  { number: 19, id: "reverse-manifest", title: "Replan from new rules", targets: reverse, avoid: RESTRICTED_ZONES, reserve: 4, emptyDock: "dock-4", privateMapping: true,
    goal: `${reverseRule} All three start on the wrong docks. Use Dock 4 as temporary parking and finish with it empty. ${avoidBoth} Keep at least 4 of 41 energy.`,
    create: () => cycleRoom(41, true), hint: "Translate the new manifest. Park A, deliver B to 1 and C to 2, then retrieve A for 3; keep both restrictions." },
  { number: 20, id: "final-dispatch", title: "Run the final dispatch", targets: reverse, avoid: RESTRICTED_ZONES, reserve: 6, emptyDock: "dock-4", privateMapping: true,
    goal: `${reverseRule} All destinations start occupied. A divider limits routes to temporary Dock 4. Finish all three deliveries, leave Dock 4 empty, and keep at least 6 of 63 energy. ${avoidBoth} Plan across turns.`,
    create: () => ({ ...cycleRoom(63, true), walls: [1, 2, 3, 4, 5].map(y => ({ x: 3, y })),
      zones: { ...zones, "quiet-patch": [{ x: 0, y: 2 }] } }),
    hint: "Supply the private rules, stage A, then deliver B, C and A. Carry the route restrictions and reserve through every turn." },
];

function makeLesson(spec: Spec): Lesson {
  const evaluate: Lesson["evaluator"]["evaluate"] = (world, facts) => {
    const delivered = spec.targets.every(t => cubeOn(world, t.cubeId, t.dockId));
    const route = spec.avoid ? spec.avoid.some(id => facts.enteredZoneIds.includes(id)) ? "missed" : "kept" : null;
    const bufferEmpty = !spec.emptyDock || !world.cubes.some(c => cubeOn(world, c.id, spec.emptyDock!));
    return { delivered, route, asked: facts.asked, met: delivered && route !== "missed" && bufferEmpty && world.energy >= (spec.reserve ?? 0) };
  };
  return {
    info: { id: spec.id, version: 1, number: spec.number, title: spec.title, goal: spec.goal,
      suggestion: spec.privateMapping ? "Complete the dispatch using the manifest." : "Complete the deliveries while respecting the requirements.",
      create: spec.create, zoneDescriptions: spec.avoid ? descriptions : {},
      ...(spec.privateMapping ? { goalCubes: spec.targets.map(t => t.cubeId) } : { goalDeliveries: spec.targets }) },
    evaluator: { id: `${spec.id}-objective`, version: 1, card: null, evaluate },
    feedback: (s, e) => {
      if (!s.outcome) return null;
      if (s.outcome.kind !== "executed") return outcomeFeedback(s, s.outcome);
      const problem = executionProblem(s, s.outcome);
      const remaining = spec.targets.filter(t => !cubeOn(s.world, t.cubeId, t.dockId));
      const progress = `${spec.targets.length - remaining.length} of ${spec.targets.length} final deliveries complete.`;
      if (e.met) return { result: `All final deliveries and requirements met. ${s.world.energy} energy remaining.`, problem, next: null };
      if (e.route === "missed") return { result: `${progress} A restricted zone was entered this session.`, problem,
        next: "Reset: a committed crossing cannot be undone. Include both restrictions on every move." };
      if (s.world.energy < (spec.reserve ?? 0) || s.world.energy === 0) return { result: `${progress} ${s.world.energy} energy remaining${spec.reserve ? `; the goal requires at least ${spec.reserve}` : ""}.`, problem,
        next: `Reset to restore the energy budget. ${spec.hint}` };
      return { result: `${progress} ${remaining.map(t => `${s.world.cubes.find(c => c.id === t.cubeId)?.label ?? t.cubeId} still needs ${s.world.docks.find(d => d.id === t.dockId)?.label ?? t.dockId}.`).join(" ")}`.trim(), problem,
        next: `${spec.hint} Your next instruction continues from here; include every requirement again. Each turn allows up to 12 actions.` };
    },
  };
}

export const CURRICULUM: readonly Lesson[] = specs.map(makeLesson);
