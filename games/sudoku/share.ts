import { gameBySlug } from "../catalog";
import type { SudokuOutcome } from "./outcome";
import type { Difficulty } from "./puzzle";

const GAME_NAME = gameBySlug.sudoku.name;

const DIFFICULTY_NAMES: Record<Difficulty, string> = { medium: "Medium", hard: "Hard", expert: "Expert" };

export function difficultyName(difficulty: Difficulty): string {
  return DIFFICULTY_NAMES[difficulty];
}

/** A spoiler-free summary of a solved puzzle, such as "Sudoku #12 · Hard ✅". No grid is shared. Undefined until solved. */
export function shareText(puzzleNumber: number, outcome: SudokuOutcome): string | undefined {
  if (!outcome.solved) return undefined;
  return `${GAME_NAME} #${puzzleNumber} · ${difficultyName(outcome.difficulty)} ✅`;
}
