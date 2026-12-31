import { gameBySlug } from "../catalog";
import type { TargetOutcome } from "./outcome";

const GAME_NAME = gameBySlug.target.name;

/**
 * A spoiler-free summary, with no numbers or steps: "Target #12 🎯 · 4 numbers (par 3)". Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: TargetOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  const numbers = `${outcome.numbersUsed} ${outcome.numbersUsed === 1 ? "number" : "numbers"}`;
  return `${GAME_NAME} #${puzzleNumber} 🎯 · ${numbers} (par ${outcome.par})`;
}
