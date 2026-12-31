import { difficultyOn, parsePuzzle } from "../../games/sudoku/puzzle";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { SudokuPool } from "./pool";

export const SHAPE_PROBLEM =
  "definition must be 81 givens, a solution that fills the grid and agrees with them, and a difficulty";

export interface SudokuValidationContext {
  pool: SudokuPool;
  usedRepeatKeys: ReadonlySet<string>;
  date: CalendarDate;
}

/**
 * Lists everything wrong with a Sudoku puzzle definition for publishing on a date, cheaply enough for a publishing
 * run: its shape, the day's difficulty (`difficultyOn`), something left to fill in, givens not used before, and that
 * it is exactly the day's difficulty pool's entry for its givens, whose solution CI has proven unique and whose grade
 * CI has re-checked. Compares the raw pool line directly instead of re-running `parsePuzzle`.
 */
export function validateSudokuPuzzleFromPool(
  definition: unknown,
  { pool, usedRepeatKeys, date }: SudokuValidationContext,
): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems: string[] = [];
  const dayDifficulty = difficultyOn(date);
  if (puzzle.difficulty !== dayDifficulty) {
    problems.push(`${date} is for ${dayDifficulty} puzzles, not ${puzzle.difficulty}`);
  }
  if (!puzzle.givens.includes("0")) problems.push("every cell is a given");
  if (usedRepeatKeys.has(puzzle.givens)) problems.push("givens used before");
  if (puzzle.difficulty === pool.difficulty) {
    const line = pool.lineFor(puzzle.givens);
    if (line === undefined) problems.push("givens aren't in the puzzle pool");
    else if (line !== `${puzzle.givens} ${puzzle.solution}`) {
      problems.push("isn't exactly the pool's puzzle for its givens");
    }
  }
  return problems;
}
