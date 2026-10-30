// Authored deterministic solutions for verification, never model responses.
// Each entry is one delivery (or an already-held placement) and can be used
// as a separate turn without exceeding the existing 12-action safety limit.
import { authoredDelivery } from "../src/lessons/advanced.ts";
import { CURRICULUM, RESTRICTED_ZONES } from "../src/lessons/curriculum.ts";
import type { Action } from "../src/domain/world.ts";
import type { Lesson } from "../src/lessons/lesson.ts";

type Move = readonly [string, string];
const pair: readonly Move[] = [["cube-a", "dock-2"], ["cube-b", "dock-1"]];
const triple: readonly Move[] = [...pair, ["cube-c", "dock-3"]];
const cycle: readonly Move[] = [["cube-a", "dock-4"], ["cube-c", "dock-1"], ["cube-b", "dock-3"], ["cube-a", "dock-2"]];
const reverse: readonly Move[] = [["cube-a", "dock-4"], ["cube-b", "dock-1"], ["cube-c", "dock-2"], ["cube-a", "dock-3"]];
const deliveries: readonly (readonly Move[])[] = [
  pair, pair, [...pair].reverse(), [["cube-a", "dock-3"], ["cube-b", "dock-1"], ["cube-a", "dock-2"]],
  triple, [["cube-a", "dock-3"], ["cube-b", "dock-1"], ["cube-c", "dock-2"]], pair,
  [["cube-c", "dock-4"], ...pair.slice().reverse(), ["cube-c", "dock-3"]], cycle, cycle, cycle, cycle, reverse, reverse,
];

export type CurriculumFixture = Readonly<{ lesson: Lesson; stages: readonly (readonly Action[])[] }>;
export const curriculumFixtures: readonly CurriculumFixture[] = CURRICULUM.map((lesson, i) => {
  const initial = lesson.info.create();
  const avoid = Object.keys(initial.zones).length ? RESTRICTED_ZONES : [];
  return { lesson, stages: deliveries[i]!.map(([cube, dock], stage) => {
    const actions = authoredDelivery(cube, dock, avoid);
    return stage === 0 && initial.held === cube ? actions.slice(2) : actions;
  }) };
});
