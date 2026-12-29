import { GRID_SIZE, parsePuzzle, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import type { SumStrikePool } from "./pool";

/** How hard a published puzzle may be, for v1: how many of its 49 cells are struck out. */
export const MIN_STRUCK_CELLS = 15;
export const MAX_STRUCK_CELLS = 21;

export const SHAPE_PROBLEM = "definition must be a 7×7 grid of digits 1–9 and a 7×7 keep/strike solution";

export interface SumStrikeValidationContext {
  pool: SumStrikePool;
  usedRepeatKeys: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Strikeout puzzle definition for publishing, cheaply enough for a publishing run: its
 * shape, its difficulty, a grid and solution not used before, and that it is in the pool, whose every puzzle CI has
 * proven has one solution. A pool line spells out the whole puzzle, so being in the pool means being its puzzle.
 */
export function validateSumStrikePuzzleFromPool(
  definition: unknown,
  { pool, usedRepeatKeys }: SumStrikeValidationContext,
): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems = findPublishingProblems(puzzle);
  const repeatKey = repeatKeyOf(puzzle);
  if (usedRepeatKeys.has(repeatKey)) problems.push("grid and solution used before");
  if (!pool.puzzleFor(repeatKey)) problems.push("grid and solution aren't in the puzzle pool");
  return problems;
}

/** Between 15 and 21 struck cells, and every row and column strikes at least one cell and keeps at least one. */
export function findPublishingProblems(puzzle: SumStrikePuzzle): string[] {
  const problems: string[] = [];
  const struck = puzzle.solution.flat().filter((keep) => !keep).length;
  if (struck < MIN_STRUCK_CELLS || struck > MAX_STRUCK_CELLS) {
    problems.push(`${struck} struck cells, outside ${MIN_STRUCK_CELLS}–${MAX_STRUCK_CELLS}`);
  }
  if (!linesOf(puzzle.solution).every((line) => line.includes(true) && line.includes(false))) {
    problems.push("every row and column must strike at least one cell and keep at least one");
  }
  return problems;
}

function linesOf(solution: readonly (readonly boolean[])[]): boolean[][] {
  const columns = Array.from({ length: GRID_SIZE }, (_, column) => solution.map((row) => row[column]!));
  return [...solution.map((row) => [...row]), ...columns];
}
