import { GRID_SIZE, linesOf, type SumStrikePuzzle, targetsOf } from "../../games/sum-strike/puzzle";

/** How many keep/strike patterns meet every target (stopping at `limit`), and the first one found. */
export interface SolveResult {
  count: number;
  first: boolean[][] | undefined;
}

/** Two solutions are enough to tell a puzzle with one solution from one with several. */
export const ENOUGH_TO_TELL_UNIQUE = 2;

/**
 * Counts the keep/strike patterns of a puzzle's grid whose rows and columns meet its targets, up to `limit`.
 * Exhaustive: each row tries every pattern of its 7 cells that meets its target, and a partial grid is dropped as soon
 * as a column can no longer meet its target.
 */
export function countSolutions(puzzle: SumStrikePuzzle, limit = ENOUGH_TO_TELL_UNIQUE): SolveResult {
  return countSolutionsFor(puzzle.grid, targetsOf(puzzle).rows, targetsOf(puzzle).columns, limit);
}

export function countSolutionsFor(
  grid: readonly (readonly number[])[],
  rowTargets: readonly number[],
  columnTargets: readonly number[],
  limit = ENOUGH_TO_TELL_UNIQUE,
): SolveResult {
  const patternsByRow = grid.map((row, rowIndex) => patternsMeeting(row, rowTargets[rowIndex]!));
  const digitsLeftBelow = columnDigitsLeftBelow(grid);
  const columnSums = Array<number>(GRID_SIZE).fill(0);
  const chosen: number[] = [];
  let count = 0;
  let first: boolean[][] | undefined;

  function search(rowIndex: number) {
    if (count >= limit) return;
    // After the last row no digits are left below, so every column already meets its target exactly.
    if (rowIndex === GRID_SIZE) {
      count += 1;
      first ??= chosen.map(patternToLine);
      return;
    }
    for (const pattern of patternsByRow[rowIndex]!) {
      addRow(grid[rowIndex]!, pattern, 1);
      if (columnsCanStillMeetTargets(rowIndex)) {
        chosen.push(pattern);
        search(rowIndex + 1);
        chosen.pop();
      }
      addRow(grid[rowIndex]!, pattern, -1);
      if (count >= limit) break;
    }
  }

  function addRow(row: readonly number[], pattern: number, sign: 1 | -1) {
    for (let column = 0; column < GRID_SIZE; column++) {
      if (pattern & (1 << column)) columnSums[column]! += sign * row[column]!;
    }
  }

  /** After a row, each column's sum must not pass its target, and the rows below must still be able to reach it. */
  function columnsCanStillMeetTargets(rowIndex: number): boolean {
    return columnSums.every((sum, column) => {
      const target = columnTargets[column]!;
      return sum <= target && sum + digitsLeftBelow[rowIndex]![column]! >= target;
    });
  }

  search(0);
  return { count, first };
}

/** Every keep pattern of a line's 7 cells (bit set = kept) whose kept digits add up to the target. */
export function patternsMeeting(line: readonly number[], target: number): number[] {
  const patterns: number[] = [];
  for (let pattern = 0; pattern < 1 << GRID_SIZE; pattern++) {
    let sum = 0;
    for (let cell = 0; cell < GRID_SIZE; cell++) if (pattern & (1 << cell)) sum += line[cell]!;
    if (sum === target) patterns.push(pattern);
  }
  return patterns;
}

/** For each row, the sum of each column's digits in the rows below it. */
function columnDigitsLeftBelow(grid: readonly (readonly number[])[]): number[][] {
  const columns = linesOf(grid).columns;
  return grid.map((_, rowIndex) =>
    columns.map((digits) => digits.slice(rowIndex + 1).reduce((sum, digit) => sum + digit, 0)),
  );
}

export function patternToLine(pattern: number): boolean[] {
  return Array.from({ length: GRID_SIZE }, (_, cell) => (pattern & (1 << cell)) !== 0);
}
