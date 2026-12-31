import { GRID_SIZE, linesOf, type SumStrikePuzzle, targetsOf } from "../../games/sum-strike/puzzle";
import { patternsMeeting } from "./solver";

/** What line-by-line deduction knows about a cell: kept, struck, or not yet worked out. */
type Known = boolean | undefined;

const ALL_CELLS_MASK = (1 << GRID_SIZE) - 1;

/**
 * How many sweeps a player needs to solve the puzzle without guessing, one line at a time, or undefined if they would
 * have to guess. A sweep goes through every row, then every column: for each, take every keep/strike pattern that
 * meets its target and fits what is already known, and settle any cell they all agree on. Sweeps repeat until every
 * cell is settled (solved by deduction) or a sweep settles nothing (stuck).
 */
export function lineDeductionSweeps(puzzle: SumStrikePuzzle): number | undefined {
  const known: Known[][] = Array.from({ length: GRID_SIZE }, () => Array<Known>(GRID_SIZE).fill(undefined));
  const lines = lineCells(puzzle);
  for (let sweeps = 1; ; sweeps++) {
    let settledSomething = false;
    for (const line of lines) {
      const agreed = agreedCells(
        line,
        line.cells.map(([row, column]) => known[row]![column]),
      );
      if (agreed === undefined) return undefined;
      for (const [index, keep] of agreed.entries()) {
        const [row, column] = line.cells[index]!;
        if (keep !== undefined && known[row]![column] === undefined) {
          known[row]![column] = keep;
          settledSomething = true;
        }
      }
    }
    if (known.every((row) => row.every((keep) => keep !== undefined))) return sweeps;
    if (!settledSomething) return undefined;
  }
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

/**
 * Narrows `line.patterns` in place to those fitting the known cells, then returns what every fitting pattern agrees on
 * for each cell; undefined if none fits.
 */
function agreedCells(line: Line, known: readonly Known[]): Known[] | undefined {
  const fitting = line.patterns.filter((pattern) =>
    known.every((keep, cell) => keep === undefined || keep === ((pattern & (1 << cell)) !== 0)),
  );
  line.patterns = fitting;
  if (fitting.length === 0) return undefined;
  let alwaysKept = ALL_CELLS_MASK;
  let sometimesKept = 0;
  for (const pattern of fitting) {
    alwaysKept &= pattern;
    sometimesKept |= pattern;
  }
  return known.map((_, cell) => {
    const bit = 1 << cell;
    if (alwaysKept & bit) return true;
    if (!(sometimesKept & bit)) return false;
    return undefined;
  });
}
