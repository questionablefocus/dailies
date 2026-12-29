import { GRID_SIZE, linesOf, type SumStrikePuzzle, targetsOf } from "../../games/sum-strike/puzzle";
import { patternsMeeting } from "./solver";

/** What line-by-line deduction knows about a cell: kept, struck, or not yet worked out. */
type Known = boolean | undefined;

/**
 * Whether a player can solve the puzzle without guessing, one line at a time: for each row and column, take every
 * keep/strike pattern that meets its target and fits what is already known, and settle any cell they all agree on.
 * Repeat until nothing changes. The puzzle can be solved by deduction if every cell gets settled.
 */
export function solvesByLineDeduction(puzzle: SumStrikePuzzle): boolean {
  const known: Known[][] = Array.from({ length: GRID_SIZE }, () => Array<Known>(GRID_SIZE).fill(undefined));
  const lines = lineCells(puzzle);
  let settledSomething = true;
  while (settledSomething) {
    settledSomething = false;
    for (const line of lines) {
      const agreed = agreedCells(
        line.patterns,
        line.cells.map(([row, column]) => known[row]![column]),
      );
      if (agreed === undefined) return false;
      for (const [index, keep] of agreed.entries()) {
        const [row, column] = line.cells[index]!;
        if (keep !== undefined && known[row]![column] === undefined) {
          known[row]![column] = keep;
          settledSomething = true;
        }
      }
    }
  }
  return known.every((row) => row.every((keep) => keep !== undefined));
}

interface Line {
  cells: [number, number][];
  patterns: number[];
}

/** Each row and column with its cells' positions and every pattern that meets its target. */
function lineCells(puzzle: SumStrikePuzzle): Line[] {
  const digits = linesOf(puzzle.grid);
  const targets = targetsOf(puzzle);
  const positions = Array.from({ length: GRID_SIZE }, (_, index) => index);
  const rows = digits.rows.map((line, row) => ({
    cells: positions.map((column): [number, number] => [row, column]),
    patterns: patternsMeeting(line, targets.rows[row]!),
  }));
  const columns = digits.columns.map((line, column) => ({
    cells: positions.map((row): [number, number] => [row, column]),
    patterns: patternsMeeting(line, targets.columns[column]!),
  }));
  return [...rows, ...columns];
}

/** For each cell of a line, what every pattern that fits the known cells agrees on; undefined if none fits. */
function agreedCells(patterns: readonly number[], known: readonly Known[]): Known[] | undefined {
  const fitting = patterns.filter((pattern) =>
    known.every((keep, cell) => keep === undefined || keep === ((pattern & (1 << cell)) !== 0)),
  );
  if (fitting.length === 0) return undefined;
  return known.map((_, cell) => {
    const kept = fitting.map((pattern) => (pattern & (1 << cell)) !== 0);
    if (kept.every(Boolean)) return true;
    if (kept.every((keep) => !keep)) return false;
    return undefined;
  });
}
