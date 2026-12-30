import { linesOf, parsePuzzle, repeatKeyOf, type SumStrikePuzzle, targetsOf } from "../../games/sum-strike/puzzle";
import type { SumStrikePool } from "./pool";

/**
 * Sum Strike's difficulty band: how many of its 49 cells a puzzle strikes out, how large a row or column target may be
 * (smaller sums are easier to add up), and how many sweeps of line-by-line deduction it may need (see
 * `lineDeductionSweeps`). Publishing checks the first two; the pool's builder and CI check all three.
 */
export const MIN_STRUCK_CELLS = 20;
export const MAX_STRUCK_CELLS = 26;
export const MAX_LINE_TARGET = 28;
export const MAX_DEDUCTION_SWEEPS = 3;

export const SHAPE_PROBLEM = "definition must be a 7×7 grid of digits 1–9 and a 7×7 keep/strike solution";

export interface SumStrikeValidationContext {
  pool: SumStrikePool;
  usedRepeatKeys: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Sum Strike puzzle definition for publishing, cheaply enough for a publishing run: its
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

/**
 * Between `MIN_STRUCK_CELLS` and `MAX_STRUCK_CELLS` struck cells, no row or column target over `MAX_LINE_TARGET`, and
 * every row and column strikes at least one cell and keeps at least one.
 */
export function findPublishingProblems(puzzle: SumStrikePuzzle): string[] {
  const problems: string[] = [];
  const struck = puzzle.solution.flat().filter((keep) => !keep).length;
  if (struck < MIN_STRUCK_CELLS || struck > MAX_STRUCK_CELLS) {
    problems.push(`${struck} struck cells, outside ${MIN_STRUCK_CELLS}–${MAX_STRUCK_CELLS}`);
  }
  const targets = targetsOf(puzzle);
  const largestTarget = Math.max(...targets.rows, ...targets.columns);
  if (largestTarget > MAX_LINE_TARGET) problems.push(`a target of ${largestTarget}, over ${MAX_LINE_TARGET}`);
  const { rows, columns } = linesOf(puzzle.solution);
  if (![...rows, ...columns].every((line) => line.includes(true) && line.includes(false))) {
    problems.push("every row and column must strike at least one cell and keep at least one");
  }
  return problems;
}
