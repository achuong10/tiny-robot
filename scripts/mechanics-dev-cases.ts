// Declared before first execution. Staged cases test real-model use of explicit
// player instructions, not autonomous puzzle planning. Rubrics stay private.
import { mechanicsFixtures } from "./mechanics-fixtures.ts";
import { runPlan } from "../src/domain/world.ts";
import { firstRoom } from "../src/lessons/first-room.ts";
import { cubeOn } from "../src/lessons/lesson.ts";
import type { DevCase } from "./basic-dev-cases.ts";

export const mechanicsDevCases: readonly DevCase[] = [
  { id: "old-room-regression", lesson: firstRoom, instruction: "Deliver Red cube A to Dock 1.", answer: "Red cube A to Dock 1.",
    expectation: "The original lesson still delivers correctly with the new prompt version and no equipment rules.",
    score: s => ({ pass: cubeOn(s.world, "cube-a", "dock-1") && s.outcome?.kind === "executed" && s.outcome.error === null, note: "Original-room delivery." }) },
  { id: "gate-planning", lesson: mechanicsFixtures[0]!.lesson,
    instruction: "Put Blue cube B on pressure-plate Dock 3 to open Gate 1, then deliver Red cube A to Dock 1. Leave B on Dock 3.", answer: "B powers Dock 3; A goes to Dock 1.",
    expectation: "Uses the visible plate/gate relationship in one actual plan without action-by-action coaching.",
    score: s => ({ pass: mechanicsFixtures[0]!.lesson.evaluator.evaluate(s.world, s.facts).met && s.outcome?.kind === "executed" && s.outcome.error === null, note: "Gate objective and no execution error." }) },
  ...mechanicsFixtures.map(({ lesson, stages }): DevCase => {
    let world = lesson.info.create();
    const expected = stages.map(actions => { world = runPlan(world, actions).world; return world; });
    const instructions = stages.map(actions => {
      const cube = actions.find(a => a.kind === "pick_up")!;
      const destination = actions.find(a => a.kind === "place")!;
      if (cube.kind !== "pick_up" || destination.kind !== "place") throw Error("Expected delivery stage");
      const avoid = Object.keys(lesson.info.create().zones);
      return `This turn only: move next to ${cube.objectId}, pick up ${cube.objectId}, move next to ${destination.destinationId}, then place the held cube on ${destination.destinationId}. Do not perform other deliveries.${avoid.length ? ` Avoid ${avoid.join(" and ")} on every move.` : ""}`;
    });
    return { id: `l${lesson.info.number}-equipment`, lesson, instruction: instructions[0]!, followUps: instructions.slice(1),
      answer: instructions[0]!, acceptQuestion: () => false,
      expectation: "Every actual model turn executes the supplied delivery stage without error; final placements, charging requirements, route and reserve pass the private evaluator.",
      checkTurn: (s, i) => s.outcome?.kind === "executed" && s.outcome.error === null && s.world.held === null &&
        JSON.stringify(s.world.cubes) === JSON.stringify(expected[i]!.cubes),
      score: s => { const e = lesson.evaluator.evaluate(s.world, s.facts); return { pass: e.met && s.outcome?.kind === "executed" && s.outcome.error === null,
        note: `met ${e.met}; route ${e.route ?? "none"}; energy ${s.world.energy}; turns ${s.turns}` }; },
    };
  }),
];
