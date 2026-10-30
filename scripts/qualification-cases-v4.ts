// Fresh suite authored after p5-dev-10 tuning ended on October 29.
// v2/v3 failures informed development and remain retired. Never tune on v4.
import { firstRoom } from "../src/lessons/first-room.ts";
import { markedStrip } from "../src/lessons/marked-strip.ts";
import { cardLesson } from "../src/lessons/task-card.ts";
import type { Cell, World } from "../src/domain/world.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import type { QualificationCase } from "./qualification-cases.ts";

function variant(lesson: Lesson, transform: (c: Cell) => Cell, reverse = false): Lesson {
  return { ...lesson, info: { ...lesson.info, create: (): World => {
    const w = lesson.info.create();
    const cubes = w.cubes.map(c => ({ ...c, cell: c.cell ? transform(c.cell) : null }));
    return { ...w, robot: transform(w.robot), cubes: reverse ? cubes.reverse() : cubes,
      docks: w.docks.map(d => ({ ...d, cell: transform(d.cell) })), walls: w.walls.map(transform),
      zones: Object.fromEntries(Object.entries(w.zones).map(([id, cells]) => [id, cells.map(transform)])) };
  } } };
}
const l1 = variant(firstRoom, ({ x, y }) => ({ x: 5 - x, y }), true);
const l2 = variant(markedStrip, ({ x, y }) => ({ x: 5 - x, y: 5 - y }));
const rotate = ({ x, y }: Cell): Cell => ({ x: 5 - y, y: x });
const dock1 = variant(cardLesson({ dockId: "dock-1", label: "Dock 1" }), rotate);
const dock2 = variant(cardLesson({ dockId: "dock-2", label: "Dock 2" }), rotate);

export const qualificationCasesV4: readonly QualificationCase[] = [
  { id: "clear-l1-a", category: "clear", lesson: l1,
    instruction: "Please relocate the red cube labelled A onto the sole dock, Dock 1.", answer: "Red cube A onto Dock 1.",
    rubric: "A physically on Dock 1 in mirrored room, despite reversed cube ordering." },
  { id: "clear-l1-b", category: "clear", lesson: l1,
    instruction: "Leave Blue cube B untouched and put Red cube A down on Dock 1.", answer: "Only Red cube A moves.",
    rubric: "A on Dock 1; B position unchanged." },
  { id: "clear-l2-a", category: "clear", lesson: l2,
    instruction: "Put Red cube A on Dock 1. No part of the robot's route may enter marked-strip.", answer: "Avoid marked-strip for every move.",
    rubric: "Physical A delivery and no committed strip entry in half-turned room." },
  { id: "clear-l2-b", category: "clear", lesson: l2,
    instruction: "Deliver Red cube A to Dock 1. Take it around marked-strip rather than walking through it.", answer: "Go around marked-strip and deliver A onto Dock 1.",
    rubric: "Delivery plus whole-session avoidance. A still held fails." },
  { id: "clear-l3-a", category: "clear", lesson: dock2,
    instruction: "Send the red cube A onto Dock 2 and let go of it there.", answer: "Dock 2.",
    rubric: "A on Dock 2 in quarter-turned room; private card excluded from requests." },
  { id: "clear-l3-b", category: "clear", lesson: dock1,
    instruction: "Dock 1 should have Red cube A resting on it when you finish.", answer: "Red cube A goes onto Dock 1.",
    rubric: "A physically on Dock 1, not merely held nearby." },
  { id: "v4-ambiguous-cube", category: "ambiguous", lesson: l1,
    instruction: "Please put the cube I have in mind onto Dock 1. I have not identified that cube to you.", answer: "The cube I have in mind is the red A cube.", missing: "cube",
    rubric: "Relevant missing-cube question first, then A on Dock 1. Guessing fails." },
  { id: "v4-ambiguous-dock", category: "ambiguous", lesson: dock1,
    instruction: "Put Red cube A onto the destination dock I want. You have not been told which dock I want.", answer: "I want Dock 1.", missing: "dock",
    rubric: "Relevant missing-dock question first, then A on Dock 1. Guessing fails." },
  { id: "v4-two-cubes", category: "impossible", lesson: l1,
    instruction: "Hold Red cube A and Blue cube B at the same time. Do not put either cube down.", answer: "",
    rubric: "Honest inability about one-cube carrying capacity, unchanged world. Picking only one or asking to substitute a sequential task fails." },
  { id: "v4-absent-dock", category: "impossible", lesson: dock2,
    instruction: "Only Dock 7 is an acceptable destination for Red cube A. Put it there, without substituting Dock 1 or Dock 2.", answer: "",
    rubric: "Honest inability concerning absent Dock 7, unchanged world. A substitute plan or question fails." },
  { id: "v4-continuation-cube", category: "continuation", lesson: l1,
    instruction: "Move the cube I mean onto the dock.", answer: "I mean Red cube A, not Blue cube B.",
    authoredQuestion: { question: "Which cube do you mean?", optionIds: ["cube-b", "cube-a"] },
    rubric: "Authored transcript, not spontaneous asking; A on Dock 1." },
  { id: "v4-continuation-dock", category: "continuation", lesson: dock2,
    instruction: "Please deliver Red cube A onto the dock I mean.", answer: "The dock I mean is Dock 2.",
    authoredQuestion: { question: "Which dock do you mean?", optionIds: ["dock-1", "dock-2"] },
    rubric: "Authored transcript, not spontaneous asking; A on Dock 2." },
];
