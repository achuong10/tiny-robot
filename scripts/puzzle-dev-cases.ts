// Frozen before first execution. Staged feasibility and independently worded
// goal-only challenges are labeled separately; neither is learner evidence.
import { puzzleFixtures } from "./puzzle-fixtures.ts";
import { runPlan } from "../src/domain/world.ts";
import { firstRoom } from "../src/lessons/first-room.ts";
import { cubeOn } from "../src/lessons/lesson.ts";
import { mechanicsDevCases } from "./mechanics-dev-cases.ts";
import type { DevCase } from "./basic-dev-cases.ts";

const commands: readonly (readonly [number, string])[] = [
  [31, "Finish A on Dock 2, B on Dock 1 and C on Dock 8. Leave other docks empty."],
  [40, "Finish A on Dock 2, B on Dock 8 and C on Dock 1. Use chargers 7 and 6. Leave other docks empty."],
  [41, "Activate the memory gate. Finish A on Dock 1, B on Dock 2 and C on Dock 8. Leave other docks empty."],
  [50, "Activate the memory gate and use chargers 5 and 6. Finish A on Dock 2, B on Dock 1, C on Dock 8. Leave other docks empty."],
  [51, "Finish A on Dock 1, B on Dock 3 and C on Dock 2. Leave all other docks empty."],
  [60, "Activate memory Gate 1. Finish A on Dock 2, B on Dock 8, C on Dock 1. Use chargers 5 and 8; keep at least 1 energy; other docks empty."],
  [61, "Finish A on Dock 2, B on Dock 8, C on Dock 1. Keep 2 energy and leave all other docks empty."],
  [70, "Activate memory Gate 1; use chargers 6 and 8. Finish A on Dock 1, B on Dock 2, C on Dock 8. Keep 2 energy; other docks empty."],
  [71, "Activate memory Gate 1; use charger 8. Finish A on Dock 1, B on Dock 2, C on Dock 8. Keep 3 energy; other docks empty."],
  [80, "Activate both memory gates and use chargers 5, 6 and 10. Finish A on Dock 1, B on Dock 2, C on Dock 8, D on Dock 7. Keep 3 energy; other docks empty."],
  [81, "Activate both memory gates and use chargers 5 and 6. Finish A on Dock 1, B on Dock 2, C on Dock 8, D on Dock 7. Keep 4 energy; other docks empty."],
  [90, "Activate both memory gates; use chargers 5, 6 and 10. Finish A on Dock 1, B on Dock 2, C on Dock 8, D on Dock 7. Avoid quiet-patch every move; keep 4 energy; other docks empty."],
  [91, "Activate both memory gates and use chargers 5 and 6. Finish A on Dock 1, B on Dock 2, C on Dock 8, D on Dock 7. Keep 6 energy; other docks empty."],
  [100, "Activate both memory gates; use chargers 5, 6 and 10. Finish A on Dock 2, D on Dock 1, B on Dock 8, C on Dock 7. Avoid quiet-patch on every move; keep 6 energy; other docks empty."],
];

export const puzzleDevCases: readonly DevCase[] = [
  { id: "old-room-regression", lesson: firstRoom, instruction: "Deliver Red cube A to Dock 1.", answer: "A to Dock 1.",
    expectation: "Original room still completes without new-equipment rules.", score: s => ({ pass: cubeOn(s.world, "cube-a", "dock-1") && s.outcome?.kind === "executed" && s.outcome.error === null, note: "Original delivery." }) },
  { ...mechanicsDevCases.find(c => c.id === "l30-equipment")!, id: "old-equipment-regression" },
  ...puzzleFixtures.map(({ lesson, stages }): DevCase => {
    let world = lesson.info.create();
    const expected = stages.map(actions => { world = runPlan(world, actions).world; return world; });
    const instructions = stages.map(actions => {
      const pick = actions.find(a => a.kind === "pick_up")!, place = actions.find(a => a.kind === "place")!;
      if (pick.kind !== "pick_up" || place.kind !== "place") throw Error("Expected authored carry stage");
      return `This turn only: move next to ${pick.objectId}, pick up ${pick.objectId}, move next to ${place.destinationId}, then place the held cube on ${place.destinationId}. Do not perform other deliveries.${lesson.info.create().zones["quiet-patch"] ? " Avoid quiet-patch on every move." : ""}`;
    });
    return { id: `l${lesson.info.number}-staged`, lesson, instruction: instructions[0]!, followUps: instructions.slice(1), answer: instructions[0]!, acceptQuestion: () => false,
      expectation: "Coached feasibility: actual model executes each explicit stage without errors and meets the final objective; not autonomous puzzle solving.",
      checkTurn: (s, i) => s.outcome?.kind === "executed" && s.outcome.error === null && s.world.held === null && JSON.stringify(s.world.cubes) === JSON.stringify(expected[i]!.cubes),
      score: s => ({ pass: lesson.evaluator.evaluate(s.world, s.facts).met && s.outcome?.kind === "executed" && s.outcome.error === null,
        note: `staged objective ${lesson.evaluator.evaluate(s.world, s.facts).met}; energy ${s.world.energy}; turns ${s.turns}` }),
    };
  }),
  ...commands.map(([number, command]): DevCase => {
    const lesson = puzzleFixtures[number - 31]!.lesson;
    const instruction = `${command} Find your own legal sequence. Use at most 12 actions this turn; partial progress is allowed.`;
    return { id: `l${number}-goal-only`, lesson, instruction, followUps: Array.from({ length: 3 }, () => instruction), stopWhenMet: true,
      answer: command, acceptQuestion: () => false,
      expectation: "Goal-only development challenge, at most four actual turns, stopping when met. No staging solution or clue supplied; failures retained separately from coached feasibility.",
      score: s => ({ pass: lesson.evaluator.evaluate(s.world, s.facts).met, note: `goal-only objective ${lesson.evaluator.evaluate(s.world, s.facts).met}; energy ${s.world.energy}; actual turns ${s.turns}` }),
    };
  }),
];
