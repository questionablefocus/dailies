import { gameBySlug } from "../catalog";
import { LIVES, livesLeft } from "./board";
import type { SumStrikeOutcome } from "./outcome";

const GAME_NAME = gameBySlug["sum-strike"].name;

/**
 * A spoiler-free summary of a solved puzzle, with the lives left in the solving attempt and any restarts, such as
 * "Sum Strike #12 ✅ solved · 💜💜🤍 · 1 restart". No grid is shared. Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: SumStrikeOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  const restarts =
    outcome.restarts === 0 ? "" : ` · ${outcome.restarts} ${outcome.restarts === 1 ? "restart" : "restarts"}`;
  return `${GAME_NAME} #${puzzleNumber} ✅ solved · ${heartsFor(livesLeft(outcome.mistakes))}${restarts}`;
}

/** The lives as hearts, left then lost, such as "💜💜🤍". */
function heartsFor(left: number): string {
  return "💜".repeat(left) + "🤍".repeat(LIVES - left);
}
