import { LIVES } from "./board";
import type { SumStrikeOutcome } from "./outcome";

const GAME_NAME = "Strikeout";
const LIFE_LEFT = "❤️";
const LIFE_LOST = "🤍";

/**
 * A spoiler-free summary of a solved puzzle, with the lives left in the solving attempt and any restarts, such as
 * "Strikeout #12 ✅ solved · ❤️❤️🤍 · 1 restart". No grid is shared. Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: SumStrikeOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  const livesLeft = LIVES - outcome.mistakes;
  const lives = LIFE_LEFT.repeat(livesLeft) + LIFE_LOST.repeat(LIVES - livesLeft);
  const restarts =
    outcome.restarts === 0 ? "" : ` · ${outcome.restarts} ${outcome.restarts === 1 ? "restart" : "restarts"}`;
  return `${GAME_NAME} #${puzzleNumber} ✅ solved · ${lives}${restarts}`;
}
