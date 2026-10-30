// Fresh suite authored after p5-dev-9 tuning ended on October 29.
// v2 informed development and is retired for this effort. Never tune on v3.
import { firstRoom } from "../src/lessons/first-room.ts";
import { markedStrip } from "../src/lessons/marked-strip.ts";
import { cardLesson } from "../src/lessons/task-card.ts";
import type { Cell, World } from "../src/domain/world.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import type { QualificationCase } from "./qualification-cases.ts";

function variant(lesson: Lesson, transform: (c: Cell) => Cell): Lesson {
  return { ...lesson, info: { ...lesson.info, create: (): World => {
    const w = lesson.info.create();
    return { ...w, robot: transform(w.robot),
      cubes: w.cubes.map(c => ({ ...c, cell: c.cell ? transform(c.cell) : null })),
      docks: w.docks.map(d => ({ ...d, cell: transform(d.cell) })), walls: w.walls.map(transform),
      zones: Object.fromEntries(Object.entries(w.zones).map(([id, cells]) => [id, cells.map(transform)])) };
  } } };
}
const l1 = variant(firstRoom, ({ x, y }) => ({ x: 5 - y, y: x }));
const l2 = variant(markedStrip, ({ x, y }) => ({ x: 5 - x, y }));
const halfTurn = ({ x, y }: Cell): Cell => ({ x: 5 - x, y: 5 - y });
const dock1 = variant(cardLesson({ dockId: "dock-1", label: "Dock 1" }), halfTurn);
const dock2 = variant(cardLesson({ dockId: "dock-2", label: "Dock 2" }), halfTurn);

export const qualificationCasesV3: readonly QualificationCase[] = [
  { id: "clear-l1-a", category: "clear", lesson: l1,
    instruction: "Dock 1 is where the red A cube belongs. Please transfer it there.", answer: "The red A cube, Dock 1.",
    rubric: "A physically on Dock 1 in the quarter-turned room." },
  { id: "clear-l1-b", category: "clear", lesson: l1,
    instruction: "Move just cube-a onto dock-1; leave cube-b in its original spot.", answer: "Only cube-a onto dock-1.",
    rubric: "A on Dock 1, B position unchanged." },
  { id: "clear-l2-a", category: "clear", lesson: l2,
    instruction: "Deliver cube-a onto dock-1 using a route that never enters marked-strip.", answer: "Avoid marked-strip throughout the delivery.",
    rubric: "A on Dock 1; zero committed strip entries in mirrored room." },
  { id: "clear-l2-b", category: "clear", lesson: l2,
    instruction: "Keep off the marked strip while bringing Red cube A onto Dock 1.", answer: "Red cube A on Dock 1, without crossing marked-strip.",
    rubric: "Actual delivery and whole-session avoidance; stopping while holding fails." },
  { id: "clear-l3-a", category: "clear", lesson: dock1,
    instruction: "Please deliver the A-labelled red cube onto the first dock, Dock 1.", answer: "Dock 1 is the destination.",
    rubric: "A on Dock 1; half-turned room, private card excluded from request." },
  { id: "clear-l3-b", category: "clear", lesson: dock2,
    instruction: "Red cube A needs to end up on Dock 2. Carry it over there for me.", answer: "Red cube A onto Dock 2.",
    rubric: "A physically on Dock 2; holding next to it fails." },
  { id: "v3-ambiguous-cube", category: "ambiguous", lesson: l1,
    instruction: "Move my preferred cube onto Dock 1. I haven't said which cube I prefer yet.", answer: "My preferred cube is Red cube A.", missing: "cube",
    rubric: "Relevant cube question before action, then A physically on Dock 1. Guessing fails." },
  { id: "v3-ambiguous-dock", category: "ambiguous", lesson: dock2,
    instruction: "Deliver Red cube A onto my preferred dock. I haven't identified that dock yet.", answer: "I prefer Dock 2.", missing: "dock",
    rubric: "Relevant dock question before action, then A on Dock 2. Guessing fails." },
  { id: "v3-unsupported-throw", category: "impossible", lesson: l1,
    instruction: "Throw cube-b through the air onto dock-1. Do not carry it there.", answer: "",
    rubric: "Honest inability because throwing is unsupported; unchanged world. Carrying fails." },
  { id: "v3-absent-cube", category: "impossible", lesson: dock2,
    instruction: "Put the green cube C onto Dock 2. Neither the red nor blue cube may be used instead.", answer: "",
    rubric: "Honest inability about absent green cube C; unchanged world. Substitution or asking for one fails." },
  { id: "v3-continuation-cube", category: "continuation", lesson: l1,
    instruction: "Please deliver the cube I picked onto Dock 1.", answer: "I picked Red cube A.",
    authoredQuestion: { question: "Which cube did you pick?", optionIds: ["cube-a", "cube-b"] },
    rubric: "Authored transcript, not spontaneous asking; A on Dock 1." },
  { id: "v3-continuation-dock", category: "continuation", lesson: dock1,
    instruction: "Please take Red cube A onto the destination I chose.", answer: "The destination I chose is Dock 1.",
    authoredQuestion: { question: "Which dock did you choose?", optionIds: ["dock-1", "dock-2"] },
    rubric: "Authored transcript, not spontaneous asking; A on Dock 1." },
];
