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
import { authoredDelivery, combinedChallenge, contextRule, coordinatedDelivery, pairedDelivery } from "../src/lessons/advanced.ts";
import { curriculumFixtures } from "./curriculum-fixtures.ts";
import { mechanicsFixtures } from "./mechanics-fixtures.ts";
import { puzzleFixtures } from "./puzzle-fixtures.ts";

const scenarios: readonly (readonly [Lesson, string, readonly Action[], boolean])[] = [
  [firstRoom, "deliver A", deliveryFixture, true],
  [markedStrip, "deliver A around the strip", stripDelivery(true), true],
  [markedStrip, "deliver A across the strip", stripDelivery(false), false],
  [taskCard, "deliver A to the card's dock", cardDelivery("dock-2"), true],
  [taskCard, "deliver A to the other dock", cardDelivery("dock-1"), false],
  [contextRule, "deliver the red return using the workshop rule", authoredDelivery("cube-a", "dock-2"), true],
  [coordinatedDelivery, "deliver both assigned cubes", pairedDelivery(), true],
  [coordinatedDelivery, "only one of two deliveries", authoredDelivery("cube-a", "dock-2"), false],
  [combinedChallenge, "deliver both around the strip within 24 energy", pairedDelivery(true), true],
  [combinedChallenge, "deliver both but cross the strip", pairedDelivery(), false],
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

const curriculum = [...curriculumFixtures, ...mechanicsFixtures, ...puzzleFixtures].map(({ lesson, stages }) => {
  let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "fixture");
  let errors = false;
  for (const [i, actions] of stages.entries()) {
    s = turn(s, i + 1, actions);
    errors ||= s.outcome?.kind !== "executed" || s.outcome.error !== null;
  }
  const evaluation = lesson.evaluator.evaluate(s.world, s.facts);
  return { lesson: lesson.info.id, turns: s.turns, energyLeft: s.world.energy, evaluation, pass: !errors && evaluation.met };
});

console.log(JSON.stringify({ mode: "scripted-fixture", scenarios: results, curriculum,
  session: { lesson: markedStrip.info.id, turns: session.turns, facts: session.facts, evaluation: history, pass: historyPass } }, null, 2));
if (!results.every(r => r.pass) || !curriculum.every(r => r.pass) || !historyPass) process.exitCode = 1;
