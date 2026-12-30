export const DIFFICULTIES = ["medium", "hard", "expert"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

/** A published Sudoku puzzle. Stored as JSON in `puzzles.definition`. */
export interface SudokuPuzzle {
  /** The 81 cells row by row, each a digit 1–9, or 0 for a cell the player fills in. */
  givens: string;
  /** The puzzle's one solution: 81 digits 1–9, row by row, agreeing with every given. */
  solution: string;
  difficulty: Difficulty;
}

/**
 * What players get of a puzzle: everything but the solution. The rules never read the solution (clashes and solving
 * come from the grid), so play doesn't need it.
 */
export type PublicSudokuPuzzle = Pick<SudokuPuzzle, "givens" | "difficulty">;

export const GRID_SIZE = 9;
export const CELL_COUNT = GRID_SIZE * GRID_SIZE;

/** A cell is its index in the grid, row by row: 0–80. */
export type Cell = number;

export function rowOf(cell: Cell): number {
  return Math.floor(cell / GRID_SIZE);
}

export function columnOf(cell: Cell): number {
  return cell % GRID_SIZE;
}

export function boxOf(cell: Cell): number {
  return Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3);
}

export const UNIT_COUNT = 3 * GRID_SIZE;

/** The three units (row, column and box) each cell is in, numbered 0–8 for rows, 9–17 for columns and 18–26 for boxes. */
export const UNITS_OF_CELL: readonly (readonly [number, number, number])[] = Array.from(
  { length: CELL_COUNT },
  (_, cell) => [rowOf(cell), GRID_SIZE + columnOf(cell), 2 * GRID_SIZE + boxOf(cell)] as const,
);

const GIVENS = new RegExp(`^[0-9]{${CELL_COUNT}}$`);
const SOLUTION = new RegExp(`^[1-9]{${CELL_COUNT}}$`);

/**
 * Reads a stored or submitted definition, returning it only if it is a Sudoku puzzle: givens and a solution of the
 * right shape, a solution that fills every row, column and box with 1–9, and givens that agree with it.
 */
export function parsePuzzle(definition: unknown): SudokuPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { givens, solution, difficulty } = definition as Record<string, unknown>;
  if (typeof givens !== "string" || !GIVENS.test(givens)) return undefined;
  if (typeof solution !== "string" || !SOLUTION.test(solution) || !isCompleteGrid(solution)) return undefined;
  if (!agreesWithSolution(givens, solution) || !isDifficulty(difficulty)) return undefined;
  return { givens, solution, difficulty };
}

/** Every row, column and box holds each digit 1–9 exactly once. */
function isCompleteGrid(digits: string): boolean {
  const digitsSeenByUnit = Array<number>(UNIT_COUNT).fill(0);
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const digitBit = 1 << Number(digits[cell]);
    for (const unit of UNITS_OF_CELL[cell]!) {
      if (digitsSeenByUnit[unit]! & digitBit) return false;
      digitsSeenByUnit[unit]! |= digitBit;
    }
  }
  return true;
}

function agreesWithSolution(givens: string, solution: string): boolean {
  return [...givens].every((given, cell) => given === "0" || given === solution[cell]);
}

export function isDifficulty(value: unknown): value is Difficulty {
  return DIFFICULTIES.includes(value as Difficulty);
}

/** The given digit in a cell, or 0 if the player fills it in. */
export function givenAt(puzzle: PublicSudokuPuzzle, cell: Cell): number {
  return Number(puzzle.givens[cell]);
}

/** What may never repeat across Sudoku puzzles: the givens. */
export function repeatKeyOf(puzzle: SudokuPuzzle): string {
  return puzzle.givens;
}

/**
 * The difficulty of the puzzle for a date (`YYYY-MM-DD`), from the weekday of the date itself, with no time zone:
 * Monday and Tuesday medium, Wednesday to Friday hard, Saturday and Sunday expert.
 */
export function difficultyOn(date: string): Difficulty {
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!CALENDAR_DATE.test(date) || Number.isNaN(midnight.getTime()) || !midnight.toISOString().startsWith(date)) {
    throw new Error(`Not a date: "${date}"`);
  }
  return DIFFICULTY_BY_WEEKDAY[midnight.getUTCDay()]!;
}

/** `YYYY-MM-DD`; a day that doesn't exist, such as 30 February, is caught by reading it back. */
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Indexed by `getUTCDay()`: Sunday first. */
const DIFFICULTY_BY_WEEKDAY: readonly Difficulty[] = ["expert", "medium", "medium", "hard", "hard", "hard", "expert"];
