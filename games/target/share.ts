import type { TargetOutcome } from "./outcome";
import type { TargetPuzzle } from "./puzzle";

const GAME_NAME = "Target";

/**
 * A spoiler-free summary, with no numbers or steps: "Target #12 🎯 solved in 2 tries · 4 numbers (par 3)",
 * "Target #12 · revealed", or "Target #12 · closest 3 away" while unfinished. Undefined before the first try.
 */
export function shareText(puzzleNumber: number, puzzle: TargetPuzzle, outcome: TargetOutcome): string | undefined {
  const title = `${GAME_NAME} #${puzzleNumber}`;
  if (outcome.solved) {
    const tries = pluralise(outcome.tries, "try", "tries");
    const numbers = pluralise(outcome.numbersUsed ?? 0, "number", "numbers");
    return `${title} 🎯 solved in ${tries} · ${numbers} (par ${outcome.par})`;
  }
  if (outcome.revealed) return `${title} · revealed`;
  if (outcome.closest === null) return undefined;
  return `${title} · closest ${Math.abs(outcome.closest - puzzle.target)} away`;
}

function pluralise(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
