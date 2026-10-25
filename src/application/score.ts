// P3 score (Alex, October 24): a met objective scores more for fewer turns,
// times the model's difficulty multiplier. An unmet objective scores nothing.
// 1000, 800, 600, 400, 200, then 100 per turn count at multiplier 1.
export const turnScore = (turns: number, multiplier: number): number =>
  turns < 1 ? 0 : Math.round(Math.max(100, 1000 - 200 * (turns - 1)) * multiplier);

// Best score per lesson and model.
export const bestKey = (lessonId: string, modelId: string): string => `${lessonId}/${modelId}`;
