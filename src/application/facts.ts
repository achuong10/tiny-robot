import { sameCell } from "../domain/world.ts";
import type { Frame, World } from "../domain/world.ts";
import type { Reply } from "../inference/contract.ts";

// Cumulative evidence for one lesson session, updated by the attempt reducer
// at commit boundaries only. It is bounded by the room's zone IDs and one
// question flag; saved-turn history is never the source of these facts.
// Zones the robot actually entered are kept apart from zones a plan asked to
// avoid: a proposal to avoid a zone is not evidence the route avoided it.
export type SessionFacts = Readonly<{ enteredZoneIds: readonly string[]; avoidRequestedZoneIds: readonly string[]; asked: boolean }>;
export const noFacts: SessionFacts = { enteredZoneIds: [], avoidRequestedZoneIds: [], asked: false };

// Union in the room's sorted zone order, so equal facts serialize equally.
const union = (ids: readonly string[], more: readonly string[], world: World): readonly string[] =>
  more.every(id => ids.includes(id)) ? ids : Object.keys(world.zones).sort().filter(id => ids.includes(id) || more.includes(id));

// A committed step that moves the robot adds every zone containing its new cell.
export function afterStep(f: SessionFacts, prev: World, next: World): SessionFacts {
  if (sameCell(prev.robot, next.robot)) return f;
  const entered = Object.keys(next.zones).filter(id => next.zones[id]?.some(c => sameCell(c, next.robot)));
  return entered.length === 0 ? f : { ...f, enteredZoneIds: union(f.enteredZoneIds, entered, next) };
}

// An accepted plan's supplied avoidance sets.
export function afterPlan(f: SessionFacts, world: World, reply: Extract<Reply, { kind: "plan" }>): SessionFacts {
  const avoid = reply.actions.flatMap(a => a.kind === "move_to" ? a.avoidZoneIds : []);
  return avoid.length === 0 ? f : { ...f, avoidRequestedZoneIds: union(f.avoidRequestedZoneIds, avoid, world) };
}

// An accepted clarification question, answered or not.
export const afterQuestion = (f: SessionFacts): SessionFacts => f.asked ? f : { ...f, asked: true };

// One saved turn's evidence transition, recomputed from its starting facts,
// starting room, committed frames, accepted reply and question use.
export function turnFacts(before: SessionFacts, start: World, frames: readonly Frame[], reply: Reply | null, asked: boolean): SessionFacts {
  let f = asked ? afterQuestion(before) : before;
  if (reply?.kind === "plan") f = afterPlan(f, start, reply);
  let prev = start;
  for (const frame of frames) { f = afterStep(f, prev, frame.world); prev = frame.world; }
  return f;
}
