import { withPuzzleLink } from "../share-link";
import type { SudokuOutcome } from "./outcome";
import type { Difficulty } from "./puzzle";

const GAME_NAME = "Sudoku";

const DIFFICULTY_NAMES: Record<Difficulty, string> = { medium: "Medium", hard: "Hard", expert: "Expert" };

export function difficultyName(difficulty: Difficulty): string {
  return DIFFICULTY_NAMES[difficulty];
}

/**
 * A spoiler-free summary of a solved puzzle, such as "Sudoku #12 · Hard ✅", then the puzzle's link. No grid is shared.
 * Undefined until solved.
 */
export function shareText(puzzleNumber: number, outcome: SudokuOutcome, puzzleUrl: string): string | undefined {
  if (!outcome.solved) return undefined;
  return withPuzzleLink(`${GAME_NAME} #${puzzleNumber} · ${difficultyName(outcome.difficulty)} ✅`, puzzleUrl);
}
