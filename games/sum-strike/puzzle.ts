import { isIntBetween, isRecord } from "../parse";

/** A published Sum Strike puzzle. Stored as JSON in `puzzles.definition`. */
export interface SumStrikePuzzle {
  /** 7 rows of 7 digits, 1–9. */
  readonly grid: readonly (readonly number[])[];
  /** Which cells stay (true) and which are struck out (false) in the one pattern that meets every target. */
  readonly solution: readonly (readonly boolean[])[];
}

export const GRID_SIZE = 7;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;

/** A cell's position: [row, column], each 0–6. */
export type Cell = readonly [row: number, column: number];

/** Something for each row and each column, such as their targets. */
export interface ByLine<T> {
  rows: T[];
  columns: T[];
}

/** Reads a stored or submitted definition, returning it only if it has the shape of a Sum Strike puzzle. */
export function parsePuzzle(definition: unknown): SumStrikePuzzle | undefined {
  if (!isRecord(definition)) return undefined;
  const { grid, solution } = definition;
  if (!isSquareOf(grid, isDigit) || !isSquareOf(solution, isBoolean)) return undefined;
  if (!solution.some((row) => row.includes(false))) return undefined;
  return { grid: grid.map((row) => row.slice()), solution: solution.map((row) => row.slice()) };
}

/** A grid's lines: its 7 rows, then its 7 columns, each as its 7 cells in order. */
export function linesOf<T>(grid: readonly (readonly T[])[]): ByLine<T[]> {
  return {
    rows: grid.map((row) => [...row]),
    columns: Array.from({ length: GRID_SIZE }, (_, column) => grid.map((row) => row[column]!)),
  };
}

/** Applies `measure` to each row and each column, given the line's digits and which of them stay. */
export function measureLines<T>(
  puzzle: SumStrikePuzzle,
  keep: readonly (readonly boolean[])[],
  measure: (digits: number[], kept: boolean[]) => T,
): ByLine<T> {
  const digits = linesOf(puzzle.grid);
  const kept = linesOf(keep);
  return {
    rows: digits.rows.map((line, index) => measure(line, kept.rows[index]!)),
    columns: digits.columns.map((line, index) => measure(line, kept.columns[index]!)),
  };
}

/** Each row's and column's target: the sum of the digits it keeps in the solution. */
export function targetsOf(puzzle: SumStrikePuzzle): ByLine<number> {
  return measureLines(puzzle, puzzle.solution, sumKept);
}

export function sumKept(digits: readonly number[], kept: readonly boolean[]): number {
  return digits.reduce((sum, digit, index) => (kept[index] ? sum + digit : sum), 0);
}

/**
 * What may never repeat across Sum Strike puzzles: the grid's 49 digits, row by row, then the solution as 49 characters
 * (1 kept, 0 struck), such as "3817264… 1011010…". It holds the whole puzzle, so a line of the pool is just this.
 */
export function repeatKeyOf(puzzle: SumStrikePuzzle): string {
  const digits = puzzle.grid.flat().join("");
  const pattern = puzzle.solution
    .flat()
    .map((keep) => (keep ? "1" : "0"))
    .join("");
  return `${digits} ${pattern}`;
}

const REPEAT_KEY = new RegExp(`^([1-9]{${CELL_COUNT}}) ([01]{${CELL_COUNT}})$`);

/** The puzzle a repeat key spells out. Throws if the key is malformed. */
export function puzzleFromRepeatKey(repeatKey: string): SumStrikePuzzle {
  const match = REPEAT_KEY.exec(repeatKey);
  if (!match) throw new Error(`Not a Sum Strike repeat key: "${repeatKey}"`);
  const digits = [...match[1]!].map(Number);
  const keeps = [...match[2]!].map((character) => character === "1");
  return { grid: intoRows(digits), solution: intoRows(keeps) };
}

function intoRows<T>(cells: readonly T[]): T[][] {
  return Array.from({ length: GRID_SIZE }, (_, row) => cells.slice(row * GRID_SIZE, (row + 1) * GRID_SIZE));
}

export function isOnGrid(cell: readonly unknown[]): cell is Cell {
  return cell.length === 2 && cell.every(isGridIndex);
}

function isGridIndex(index: unknown): boolean {
  return isIntBetween(index, 0, GRID_SIZE - 1);
}

function isDigit(value: unknown): value is number {
  return isIntBetween(value, 1, 9);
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
