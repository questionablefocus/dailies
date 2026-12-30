import { withPuzzleLink } from "../share-link";
import type { TargetOutcome } from "./outcome";

/**
 * A spoiler-free summary, with no numbers or steps: "Target #12 🎯 · 4 numbers (par 3)", then the puzzle's link.
 * Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: TargetOutcome, puzzleUrl: string): string | undefined {
  if (!outcome.solved) return undefined;
  const numbers = `${outcome.numbersUsed} ${outcome.numbersUsed === 1 ? "number" : "numbers"}`;
  return withPuzzleLink(`Target #${puzzleNumber} 🎯 · ${numbers} (par ${outcome.par})`, puzzleUrl);
}
