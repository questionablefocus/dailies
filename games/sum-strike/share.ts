import { gameBySlug } from "../catalog";
import { livesAsHearts, restartsSuffix } from "../lives";
import type { SumStrikeOutcome } from "./outcome";

const GAME_NAME = gameBySlug["sum-strike"].name;

/**
 * A spoiler-free summary of a solved puzzle, with the lives left in the solving attempt and any restarts, such as
 * "Sum Strike #12 ✅ solved · 💜💜🤍 · 1 restart". No grid is shared. Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: SumStrikeOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  return `${GAME_NAME} #${puzzleNumber} ✅ solved · ${livesAsHearts(outcome.mistakes, "💜")}${restartsSuffix(outcome.restarts)}`;
}
