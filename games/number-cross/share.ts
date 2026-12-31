import { gameBySlug } from "../catalog";
import { livesAsHearts, restartsSuffix } from "../lives";
import type { NumberCrossOutcome } from "./outcome";
import type { Size } from "./puzzle";

const GAME_NAME = gameBySlug["number-cross"].name;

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
  const hearts = livesAsHearts(outcome.mistakes, "🧡");
  return `${GAME_NAME} #${puzzleNumber} · ${sizeName(outcome.size)} ✅ · ${hearts}${restartsSuffix(outcome.restarts)}`;
}
