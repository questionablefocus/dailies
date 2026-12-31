import { gameBySlug } from "../catalog";
import { pluralise } from "../counts";
import type { TargetOutcome } from "./outcome";

const GAME_NAME = gameBySlug.target.name;

/**
 * A spoiler-free summary, with no numbers or steps: "Target #12 🎯 · 4 numbers (par 3)". Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: TargetOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  return `${GAME_NAME} #${puzzleNumber} 🎯 · ${pluralise(outcome.numbersUsed, "number")} (par ${outcome.par})`;
}
