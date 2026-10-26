// Deterministic scripted fixture, not model output. Each lesson's authored
// delivery runs through the production simulator and its private evaluator;
// a two-turn lesson 2 session runs through the attempt reducer to show that
// whole-session evidence outlives a later careful turn.
import { createAttempt, reduce } from "../src/application/attempt.ts";
import type { Attempt } from "../src/application/attempt.ts";
import { noFacts } from "../src/application/facts.ts";
import { runPlan } from "../src/domain/world.ts";
import type { Action } from "../src/domain/world.ts";
import { deliveryFixture, firstRoom } from "../src/lessons/first-room.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { markedStrip, STRIP, stripDelivery } from "../src/lessons/marked-strip.ts";
import { cardDelivery, taskCard } from "../src/lessons/task-card.ts";

const scenarios: readonly (readonly [Lesson, string, readonly Action[], boolean])[] = [
  [firstRoom, "deliver A", deliveryFixture, true],
  [markedStrip, "deliver A around the strip", stripDelivery(true), true],
  [markedStrip, "deliver A across the strip", stripDelivery(false), false],
  [taskCard, "deliver A to the card's dock", cardDelivery("dock-2"), true],
  [taskCard, "deliver A to the other dock", cardDelivery("dock-1"), false],
];
const results = scenarios.map(([lesson, name, actions, expectMet]) => {
  const result = runPlan(lesson.info.create(), actions);
  // Movement evidence from the committed frames, as the reducer records it.
  const entered = result.frames.some(f => (f.world.zones[STRIP] ?? []).some(c => c.x === f.world.robot.x && c.y === f.world.robot.y));
  const evaluation = lesson.evaluator.evaluate(result.world, { ...noFacts, enteredZoneIds: entered ? [STRIP] : [] });
  return { lesson: lesson.info.id, name, error: result.error, steps: result.frames.length, energyLeft: result.world.energy,
    evaluation, pass: result.error === null && evaluation.met === expectMet };
});

const turn = (s: Attempt, n: number, actions: readonly Action[]): Attempt => {
  s = reduce(s, { type: "run", instruction: `Scripted turn ${n}`, requestId: `fixture-${n}` });
  if (!s.pending) throw new Error("no pending request");
  s = reduce(s, { type: "reply", ticket: s.pending, raw: JSON.stringify({ kind: "plan", interpretation: "Scripted fixture.", actions }) });
  while (s.phase === "executing") s = reduce(s, { type: "advance" });
  return s;
};
let session = createAttempt(markedStrip.info.create(), markedStrip.info.zoneDescriptions, "fixture");
session = turn(session, 1, stripDelivery(false).slice(0, 2)); // carries A across the strip, stops beside Dock 1
session = turn(session, 2, [{ kind: "move_to", targetId: "dock-1", avoidZoneIds: [STRIP] }, { kind: "place", destinationId: "dock-1" }]);
const history = markedStrip.evaluator.evaluate(session.world, session.facts);
const historyPass = history.delivered && history.route === "missed" && !history.met && session.turns === 2;

console.log(JSON.stringify({ mode: "scripted-fixture", scenarios: results,
  session: { lesson: markedStrip.info.id, turns: session.turns, facts: session.facts, evaluation: history, pass: historyPass } }, null, 2));
if (!results.every(r => r.pass) || !historyPass) process.exitCode = 1;
