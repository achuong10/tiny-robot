import { firstRoom } from "./first-room.ts";
import type { Card, Evaluator, Lesson, LessonInfo } from "./lesson.ts";
import { markedStrip } from "./marked-strip.ts";
import { cardEvaluator, taskCard } from "./task-card.ts";

// The three lessons, in order. Each is data plus a private evaluator.
export const LESSONS: readonly Lesson[] = [firstRoom, markedStrip, taskCard];

export const lessonById = (id: string): Lesson => LESSONS.find(l => l.info.id === id) ?? firstRoom;

// A saved record's lesson, only when this build has the same version.
export const savedLesson = (id: string, version: number): LessonInfo | undefined =>
  LESSONS.find(l => l.info.id === id && l.info.version === version)?.info;

// Whether this build has an evaluator with this identity.
export const knownEvaluator = (id: string, version: number): boolean =>
  LESSONS.some(l => l.evaluator.id === id && l.evaluator.version === version);

// A saved record's evaluator, rebuilt from the record's own card, never the
// live one. Undefined when unknown or when the card does not fit it.
export function savedEvaluator(id: string, version: number, card: Card | null): Evaluator | undefined {
  const live = LESSONS.find(l => l.evaluator.id === id && l.evaluator.version === version)?.evaluator;
  if (!live) return undefined;
  if (live.card === null) return card === null ? live : undefined;
  return card === null ? undefined : cardEvaluator(card);
}
