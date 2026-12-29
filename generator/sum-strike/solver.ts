import { GRID_SIZE } from "../../games/sum-strike/puzzle";

/** How many keep/strike patterns meet every target (stopping at `limit`), and the first one found. */
export interface SolveResult {
  count: number;
  first: boolean[][] | undefined;
}

/**
 * Counts the keep/strike patterns of a grid whose rows and columns meet their targets, up to `limit` (2 is enough to
 * tell a unique puzzle from one with several solutions). Exhaustive: each row tries every pattern of its 7 cells that
 * meets its target, and a partial grid is dropped as soon as a column can no longer meet its target.
 */
export function countSolutions(
  grid: readonly (readonly number[])[],
  rowTargets: readonly number[],
  columnTargets: readonly number[],
  limit = 2,
): SolveResult {
  const patternsByRow = grid.map((row, rowIndex) => patternsMeeting(row, rowTargets[rowIndex]!));
  const digitsLeftBelow = columnDigitsLeftBelow(grid);
  const columnSums = Array<number>(GRID_SIZE).fill(0);
  const chosen: number[] = [];
  let count = 0;
  let first: boolean[][] | undefined;

  function search(rowIndex: number) {
    if (count >= limit) return;
    if (rowIndex === GRID_SIZE) {
      if (columnSums.every((sum, column) => sum === columnTargets[column])) {
        count += 1;
        first ??= chosen.map(patternToRow);
      }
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

/** Every keep pattern of a row's 7 cells (bit set = kept) whose kept digits add up to the target. */
function patternsMeeting(row: readonly number[], target: number): number[] {
  const patterns: number[] = [];
  for (let pattern = 0; pattern < 1 << GRID_SIZE; pattern++) {
    let sum = 0;
    for (let column = 0; column < GRID_SIZE; column++) if (pattern & (1 << column)) sum += row[column]!;
    if (sum === target) patterns.push(pattern);
  }
  return patterns;
}

/** For each row, the sum of each column's digits in the rows below it. */
function columnDigitsLeftBelow(grid: readonly (readonly number[])[]): number[][] {
  const below: number[][] = [];
  let running = Array<number>(GRID_SIZE).fill(0);
  for (let rowIndex = GRID_SIZE - 1; rowIndex >= 0; rowIndex--) {
    below[rowIndex] = running;
    running = running.map((sum, column) => sum + grid[rowIndex]![column]!);
  }
  return below;
}

function patternToRow(pattern: number): boolean[] {
  return Array.from({ length: GRID_SIZE }, (_, column) => (pattern & (1 << column)) !== 0);
}
