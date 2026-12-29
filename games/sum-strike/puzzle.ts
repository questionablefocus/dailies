/** A published Strikeout puzzle. Stored as JSON in `puzzles.definition`. */
export interface SumStrikePuzzle {
  /** 7 rows of 7 digits, 1–9. */
  grid: number[][];
  /** Which cells stay (true) and which are struck out (false) in the one pattern that meets every target. */
  solution: boolean[][];
}

export const GRID_SIZE = 7;

/** A cell's position: [row, column], each 0–6. */
export type Cell = readonly [row: number, column: number];

/** Reads a stored or submitted definition, returning it only if it has the shape of a Strikeout puzzle. */
export function parsePuzzle(definition: unknown): SumStrikePuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { grid, solution } = definition as Record<string, unknown>;
  if (!isSquareOf(grid, isDigit) || !isSquareOf(solution, isBoolean)) return undefined;
  return { grid, solution };
}

/** Each row's target: the sum of the digits it keeps in the solution. */
export function rowTargets(puzzle: SumStrikePuzzle): number[] {
  return puzzle.grid.map((row, rowIndex) => sumKept(row, (column) => puzzle.solution[rowIndex]![column]!));
}

/** Each column's target: the sum of the digits it keeps in the solution. */
export function columnTargets(puzzle: SumStrikePuzzle): number[] {
  return puzzle.grid[0]!.map((_, column) =>
    sumKept(
      puzzle.grid.map((row) => row[column]!),
      (rowIndex) => puzzle.solution[rowIndex]![column]!,
    ),
  );
}

/**
 * What may never repeat across Strikeout puzzles: the grid's 49 digits, row by row, then the solution as 49 characters
 * (1 kept, 0 struck), such as "3817264… 1011010…". A line of the puzzle pool starts with it.
 */
export function repeatKeyOf(puzzle: SumStrikePuzzle): string {
  const digits = puzzle.grid.flat().join("");
  const pattern = puzzle.solution
    .flat()
    .map((keep) => (keep ? "1" : "0"))
    .join("");
  return `${digits} ${pattern}`;
}

export function isOnGrid([row, column]: Cell): boolean {
  return [row, column].every((index) => Number.isInteger(index) && index >= 0 && index < GRID_SIZE);
}

function sumKept(digits: readonly number[], isKept: (index: number) => boolean): number {
  return digits.reduce((sum, digit, index) => (isKept(index) ? sum + digit : sum), 0);
}

function isDigit(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 9;
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isSquareOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is T[][] {
  return (
    Array.isArray(value) &&
    value.length === GRID_SIZE &&
    value.every((row) => Array.isArray(row) && row.length === GRID_SIZE && row.every(isItem))
  );
}
