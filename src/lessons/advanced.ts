import type { Action, World } from "../domain/world.ts";
import { cubeOn, dockUnder, executionProblem, outcomeFeedback } from "./lesson.ts";
import type { DeliveryTarget, Evaluator, Feedback, Lesson } from "./lesson.ts";
import { STRIP } from "./marked-strip.ts";

export function createContextRoom(): World {
  return {
    size: 6, robot: { x: 1, y: 1 }, held: null, energy: 40,
    cubes: [
      { id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 4, y: 2 } },
    ],
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 0, y: 4 } }, { id: "dock-2", label: "Dock 2", cell: { x: 4, y: 4 } }],
    walls: [], zones: {},
  };
}

export function createDeliveryRoom(): World {
  return {
    size: 6, robot: { x: 0, y: 2 }, held: null, energy: 40,
    cubes: [
      { id: "cube-a", label: "Red cube A", cell: { x: 1, y: 2 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 1, y: 4 } },
    ],
    docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 5, y: 2 } }, { id: "dock-2", label: "Dock 2", cell: { x: 5, y: 4 } }],
    walls: [], zones: {},
  };
}

export function createChallengeRoom(): World {
  return { ...createDeliveryRoom(), energy: 24,
    zones: { [STRIP]: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }] } };
}

// Player-facing objectives only. observe() never copies these mappings or
// the workshop rule into a request; the player supplies the missing context.
const RED_RETURN: readonly DeliveryTarget[] = [{ cubeId: "cube-a", dockId: "dock-2" }];
const TWO_DELIVERIES: readonly DeliveryTarget[] = [...RED_RETURN, { cubeId: "cube-b", dockId: "dock-1" }];

function deliveryEvaluator(id: string, targets: readonly DeliveryTarget[], avoidStrip = false): Evaluator {
  return { id, version: 1, card: null, evaluate: (world, facts) => {
    const delivered = targets.every(t => cubeOn(world, t.cubeId, t.dockId));
    const route = avoidStrip ? facts.enteredZoneIds.includes(STRIP) ? "missed" : "kept" : null;
    return { delivered, route, asked: facts.asked, met: delivered && route !== "missed" };
  } };
}

function deliveryFeedback(targets: readonly DeliveryTarget[], hint: string): Lesson["feedback"] {
  return (s, e): Feedback | null => {
    const o = s.outcome;
    if (o === null) return null;
    if (o.kind !== "executed") return outcomeFeedback(s, o);
    const problem = executionProblem(s, o);
    if (e.met) return { result: targets.length === 1
      ? "Red cube A is on Dock 2, matching the workshop rule. Goal met."
      : `Both cubes are on their assigned docks${e.route === "kept" ? " and the robot never entered the marked strip" : ""}. Goal met.`, problem, next: null };
    const pending = targets.filter(t => !cubeOn(s.world, t.cubeId, t.dockId));
    const remaining = pending.map(t => `${s.world.cubes.find(c => c.id === t.cubeId)?.label ?? t.cubeId} still needs ${s.world.docks.find(d => d.id === t.dockId)?.label ?? t.dockId}`).join("; ");
    const progress = `${targets.length - pending.length} of ${targets.length} ${targets.length === 1 ? "delivery" : "deliveries"} complete.${remaining ? ` ${remaining}.` : ""}`;
    if (e.route === "missed") return {
      result: `${progress} The robot entered the marked strip; route constraint missed.`, problem,
      next: "Entering the strip can't be undone in this session. Reset and include the restriction for every move.",
    };
    if (s.world.energy < 1) return { result: `${progress} The robot is out of energy.`, problem,
      next: "Reset. Try delivering Red cube A first, avoid extra trips, and include the route restriction if there is one." };
    // With two cubes and two docks, an incorrect docked cube plus no spare
    // carrying/dock slot cannot be rearranged: placing the held cube would
    // only fill the other dock. Movement alone cannot make a buffer slot.
    const noBuffer = s.world.cubes.filter(c => dockUnder(s.world, c.id)).length + (s.world.held === null ? 0 : 1) === s.world.docks.length;
    const blocked = pending.some(t => dockUnder(s.world, t.cubeId) !== undefined ||
      (s.world.held === t.cubeId && s.world.cubes.some(c => cubeOn(s.world, c.id, t.dockId))));
    if (noBuffer && blocked) return { result: progress, problem,
      next: "The cube placements block the remaining delivery. There is no spare dock, and the robot carries one cube at a time. Reset to try again." };
    return { result: progress, problem, next: `${hint} Your next instruction continues from here.` };
  };
}

export const contextRule: Lesson = {
  info: { id: "workshop-rule", version: 1, number: 4, title: "Give context",
    goal: "Workshop rule: red cubes are returns for Dock 2; blue cubes are dispatches for Dock 1. Deliver Red cube A using this rule.",
    suggestion: "Put the return cube where it belongs.", zoneDescriptions: {}, create: createContextRoom },
  evaluator: deliveryEvaluator("workshop-rule-delivery", RED_RETURN),
  feedback: deliveryFeedback(RED_RETURN, "Did your instruction or clarification reply explain the workshop rule? A clear instruction can still produce an incorrect result."),
};

export const coordinatedDelivery: Lesson = {
  info: { id: "coordinated-delivery", version: 1, number: 5, title: "Coordinate deliveries",
    goal: "Put Red cube A on Dock 2 and Blue cube B on Dock 1. Complete both deliveries.",
    suggestion: "Deliver both cubes.", goalDeliveries: TWO_DELIVERIES,
    zoneDescriptions: {}, create: createDeliveryRoom },
  evaluator: deliveryEvaluator("coordinated-delivery-pair", TWO_DELIVERIES),
  feedback: deliveryFeedback(TWO_DELIVERIES, "Name each cube and its destination. The robot carries one cube at a time."),
};

export const combinedChallenge: Lesson = {
  info: { id: "combined-challenge", version: 1, number: 6, title: "Combine requirements",
    goal: "Put Red cube A on Dock 2 and Blue cube B on Dock 1 without entering the marked strip. You have 24 energy; delivery order matters.",
    suggestion: "Deliver both cubes without entering the marked strip.", goalDeliveries: TWO_DELIVERIES,
    zoneDescriptions: { [STRIP]: "Marked floor cells. The robot can drive across them." }, create: createChallengeRoom },
  evaluator: deliveryEvaluator("combined-challenge-pair-route", TWO_DELIVERIES, true),
  feedback: deliveryFeedback(TWO_DELIVERIES, "Keep both cube-to-dock assignments and the route restriction explicit. Try Red cube A first to save energy."),
};

// Deterministic fixtures only, never substituted for model output in play.
export const authoredDelivery = (cubeId: string, dockId: string, avoidZoneIds: readonly string[] = []): readonly Action[] => [
  { kind: "move_to", targetId: cubeId, avoidZoneIds }, { kind: "pick_up", objectId: cubeId },
  { kind: "move_to", targetId: dockId, avoidZoneIds }, { kind: "place", destinationId: dockId },
];
export const pairedDelivery = (avoidStrip = false, blueFirst = false): readonly Action[] => {
  const targets = blueFirst ? [...TWO_DELIVERIES].reverse() : TWO_DELIVERIES;
  return targets.flatMap(t => authoredDelivery(t.cubeId, t.dockId, avoidStrip ? [STRIP] : []));
};
