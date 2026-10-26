import type { Attempt } from "../application/attempt.ts";
import type { World } from "../domain/world.ts";

// A committed final step still belongs to the current turn until the room
// shows it. Replacing that turn sooner would bypass its feedback and save.
export function turnControls(s: Attempt, settled: World): Readonly<{ busy: boolean; settling: boolean }> {
  const settling = s.outcome !== null && settled !== s.world;
  return { busy: settling || s.phase === "generating" || s.phase === "clarifying" || s.phase === "executing", settling };
}
