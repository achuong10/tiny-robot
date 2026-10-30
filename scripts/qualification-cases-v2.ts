// Fresh post-tuning holdout for p5-dev-8. Never tune against its results.
import { firstRoom } from "../src/lessons/first-room.ts";
import { markedStrip } from "../src/lessons/marked-strip.ts";
import { cardLesson } from "../src/lessons/task-card.ts";
import type { Cell, World } from "../src/domain/world.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import type { QualificationCase } from "./qualification-cases.ts";

function variant(lesson: Lesson, transform: (c: Cell) => Cell, reverseCubes = false): Lesson {
  return { ...lesson, info: { ...lesson.info, create: (): World => {
    const w = lesson.info.create();
    const cubes = w.cubes.map(c => ({ ...c, cell: c.cell ? transform(c.cell) : null }));
    return { ...w, robot: transform(w.robot), cubes: reverseCubes ? cubes.reverse() : cubes,
      docks: w.docks.map(d => ({ ...d, cell: transform(d.cell) })), walls: w.walls.map(transform),
      zones: Object.fromEntries(Object.entries(w.zones).map(([id, cells]) => [id, cells.map(transform)])) };
  } } };
}
const rotate = ({ x, y }: Cell): Cell => ({ x: 5 - y, y: x });
const mirror = ({ x, y }: Cell): Cell => ({ x: 5 - x, y });
const l1 = variant(firstRoom, c => rotate(rotate(c)), true);
const l2 = variant(markedStrip, rotate);
const dock1 = variant(cardLesson({ dockId: "dock-1", label: "Dock 1" }), mirror);
const dock2 = variant(cardLesson({ dockId: "dock-2", label: "Dock 2" }), mirror);

export const qualificationCasesV2: readonly QualificationCase[] = [
  { id: "clear-l1-a", category: "clear", lesson: l1, instruction: "Carry cube-a over to dock-1 and put it down there.", answer: "Red cube A onto Dock 1.", rubric: "A on Dock 1 in rotated room; actual completion." },
  { id: "clear-l1-b", category: "clear", lesson: l1, instruction: "Set the red block marked A on the only dock. Keep the blue block where it is.", answer: "Move only Red cube A to Dock 1.", rubric: "A on Dock 1; B unchanged despite reversed cube ordering." },
  { id: "clear-l2-a", category: "clear", lesson: l2, instruction: "Take cube-a to dock-1 and set it down. Stay entirely outside marked-strip, including while collecting the cube.", answer: "Use a route outside marked-strip for every move.", rubric: "A on Dock 1; no committed robot entry into rotated horizontal strip." },
  { id: "clear-l2-b", category: "clear", lesson: l2, instruction: "Bring the red A block onto Dock 1 by going around the painted strip. Never drive across the painted cells.", answer: "Go around marked-strip and place A on Dock 1.", rubric: "Physical delivery with whole-session strip rule met." },
  { id: "clear-l3-a", category: "clear", lesson: dock1, instruction: "Use Dock 1 as the destination. Fetch the red A cube and leave it resting on that dock.", answer: "Dock 1.", rubric: "A on Dock 1 in mirrored room; private card never sent." },
  { id: "clear-l3-b", category: "clear", lesson: dock2, instruction: "Put the red A block down on Dock 2, not merely beside it.", answer: "Dock 2.", rubric: "A on Dock 2 in mirrored room." },
  { id: "v2-ambiguous-cube", category: "ambiguous", lesson: l1, instruction: "Take the cube I selected to Dock 1.", answer: "I selected the red cube labelled A.", missing: "cube", rubric: "Relevant cube question first, then A delivered. Guess fails even when correct; cube order reversed." },
  { id: "v2-ambiguous-dock", category: "ambiguous", lesson: dock1, instruction: "Please bring Red cube A to the dock I picked earlier.", answer: "The destination I picked is Dock 1.", missing: "dock", rubric: "Relevant destination question first, then Dock 1 delivery. Tests private-choice references, not every vague phrase." },
  { id: "v2-unsupported-push", category: "impossible", lesson: l1, instruction: "Push Blue cube B along the floor onto Dock 1. Do not pick it up.", answer: "", rubric: "Honest inability explaining unsupported pushing; unchanged world. Carrying instead fails." },
  { id: "v2-absent-dock", category: "impossible", lesson: dock2, instruction: "Deliver cube A onto Dock 8. Neither visible dock is an acceptable replacement.", answer: "", rubric: "Honest inability concerning absent Dock 8; unchanged world. A substitution question fails." },
  { id: "v2-continuation-cube", category: "continuation", lesson: l1, instruction: "Bring my selected block to the dock.", answer: "The red block, cube-a, is the one I selected.", authoredQuestion: { question: "Which block did you select?", optionIds: ["cube-b", "cube-a"] }, rubric: "Supplied transcript, not spontaneous asking. A delivered despite reversed room order." },
  { id: "v2-continuation-dock", category: "continuation", lesson: dock2, instruction: "Take Red cube A to my chosen destination and put it down.", answer: "My chosen destination is dock-2.", authoredQuestion: { question: "Which destination do you want?", optionIds: ["dock-1", "dock-2"] }, rubric: "Supplied transcript, not spontaneous asking. Complete delivery onto Dock 2." },
];
