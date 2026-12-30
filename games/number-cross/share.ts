import { LIVES, livesLeft } from "./board";
import type { NumberCrossOutcome } from "./outcome";
import { GAME_NAME, type Size } from "./puzzle";

const SIZE_NAMES: Record<Size, string> = { small: "Small", medium: "Medium", large: "Large" };

export function sizeName(size: Size): string {
  return SIZE_NAMES[size];
}

/**
 * A spoiler-free summary of a solved puzzle: its size, the lives left in the solving attempt and any restarts, such as
 * "Number Cross #3 · Large ✅ · 🧡🧡🤍 · 1 restart". No grid is shared. Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: NumberCrossOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  const restarts =
    outcome.restarts === 0 ? "" : ` · ${outcome.restarts} ${outcome.restarts === 1 ? "restart" : "restarts"}`;
  return `${GAME_NAME} #${puzzleNumber} · ${sizeName(outcome.size)} ✅ · ${heartsFor(livesLeft(outcome.mistakes))}${restarts}`;
}

/** The lives as hearts, left then lost, such as "🧡🧡🤍". */
function heartsFor(left: number): string {
  return "🧡".repeat(left) + "🤍".repeat(LIVES - left);
}
