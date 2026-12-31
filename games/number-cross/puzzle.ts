import { weekdayOf } from "../weekday";

export const SIZES = ["small", "medium", "large"] as const;

export type Size = (typeof SIZES)[number];

/** How many rows and columns a grid of each size has. */
export const GRID_SIZE_BY_SIZE: Readonly<Record<Size, number>> = { small: 5, medium: 7, large: 9 };

const LARGEST_GRID_SIZE = GRID_SIZE_BY_SIZE.large;

export const OPERATORS = ["+", "-", "*", "/"] as const;

/** Stored as ASCII and shown as + − × ÷. */
export type Operator = (typeof OPERATORS)[number];

export const SMALLEST_NUMBER = 1;
export const LARGEST_NUMBER = 99;

/** One square of the grid: a number, an operator, an equals sign, or `null` for an empty square. */
export type Square = number | Operator | "=" | null;

/** A square's position: [row, column], from 0. */
export type Cell = readonly [row: number, column: number];

/** A published Number Cross puzzle. Stored as JSON in `puzzles.definition`. */
export interface NumberCrossPuzzle {
  size: Size;
  /** N rows of N squares, N being 5, 7 or 9 for the size. It holds every number, so it is also the solution. */
  grid: Square[][];
  /** The number cells the player fills in from the bank. */
  blanks: Cell[];
}

/** `a op b = c`, across (left to right) or down (top to bottom). */
export interface Equation {
  direction: "across" | "down";
  /** The cells of `a`, `b` and `c`. */
  numbers: readonly [Cell, Cell, Cell];
  operator: Operator;
}

/** What a puzzle's grid and blanks imply, worked out once per puzzle. */
interface Layout {
  equations: Equation[];
  equationsByCell: Map<number, Equation[]>;
  blankIndexByCell: Map<number, number>;
  bank: number[];
}

const layouts = new WeakMap<NumberCrossPuzzle, Layout>();

/**
 * Reads a stored or submitted definition, returning it only if it is a Number Cross puzzle: a square grid of the size's
 * width, with numbers only at even rows and columns and something on every edge, where every run of two or more filled
 * squares, across or down, is one true equation `a op b = c`, every number and operator is in an equation (an operator
 * in exactly one), the equations all connect through the numbers they share, and the blanks are distinct number cells
 * (at least one). Uniqueness and the size's bounds are the generator's.
 */
export function parsePuzzle(definition: unknown): NumberCrossPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { size, grid, blanks } = definition as Record<string, unknown>;
  if (!isSize(size) || !isGridOf(GRID_SIZE_BY_SIZE[size], grid) || !Array.isArray(blanks)) return undefined;
  const puzzle: NumberCrossPuzzle = { size, grid: grid.map((row) => [...row]), blanks: [] };
  for (const blank of blanks) {
    if (!Array.isArray(blank) || !isCellWithin(grid.length, blank)) return undefined;
    puzzle.blanks.push([blank[0], blank[1]]);
  }
  const layout = workOutLayout(puzzle);
  if (!layout) return undefined;
  layouts.set(puzzle, layout);
  return puzzle;
}

/**
 * The puzzle's layout: the one `parsePuzzle` worked out, or worked out now for a puzzle made another way (such as the
 * generator's). Throws if its grid or blanks break the rules `parsePuzzle` checks.
 */
function layoutOf(puzzle: NumberCrossPuzzle): Layout {
  let layout = layouts.get(puzzle);
  if (!layout) {
    layout = workOutLayout(puzzle);
    if (!layout) throw new Error("Not a Number Cross puzzle");
    layouts.set(puzzle, layout);
  }
  return layout;
}

/** Every equation in the grid: the across ones row by row, then the down ones column by column. */
export function equationsOf(puzzle: NumberCrossPuzzle): readonly Equation[] {
  return layoutOf(puzzle).equations;
}

/** The operator and `=` squares of an equation: the squares just after `a` and `b`. */
export function symbolSquaresOf({ numbers: [a, b], direction }: Equation): [Cell, Cell] {
  const after = ([row, column]: Cell): Cell => (direction === "across" ? [row, column + 1] : [row + 1, column]);
  return [after(a), after(b)];
}

/** The one or two equations a number cell is in (none for any other square). */
export function equationsThrough(puzzle: NumberCrossPuzzle, cell: Cell): readonly Equation[] {
  return layoutOf(puzzle).equationsByCell.get(keyOf(cell)) ?? [];
}

/** Where a cell is in `puzzle.blanks`, or undefined if it isn't a blank. */
export function blankIndexOf(puzzle: NumberCrossPuzzle, cell: Cell): number | undefined {
  return layoutOf(puzzle).blankIndexByCell.get(keyOf(cell));
}

/** The numbers the player places: the blanks' numbers, smallest first, with repeats. */
export function bankOf(puzzle: NumberCrossPuzzle): readonly number[] {
  return layoutOf(puzzle).bank;
}

/** The number in a number cell, which for a blank is the one solution's number. */
export function numberAt(puzzle: NumberCrossPuzzle, [row, column]: Cell): number {
  const square = puzzle.grid[row]?.[column];
  if (typeof square !== "number") throw new Error(`No number at row ${row}, column ${column}`);
  return square;
}

/** The result of `a op b`, or NaN when division isn't exact. */
export function applyOperator(a: number, operator: Operator, b: number): number {
  switch (operator) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return a % b === 0 ? a / b : Number.NaN;
  }
}

/**
 * What may never repeat across Number Cross puzzles: the size, then each row, with `.` for an empty square and `?`
 * before a blank's number, such as "small ?12*?2=24 ..+.* ..46.?3 ..=.= ..48.72". Two numbers are never side by side
 * in a row (a run of filled squares is an equation), so every row reads back unambiguously.
 */
export function repeatKeyOf(puzzle: NumberCrossPuzzle): string {
  const rows = puzzle.grid.map((squares, row) =>
    squares
      .map((square, column) => {
        if (square === null) return ".";
        if (typeof square !== "number") return square;
        return blankIndexOf(puzzle, [row, column]) === undefined ? String(square) : `?${square}`;
      })
      .join(""),
  );
  return [puzzle.size, ...rows].join(" ");
}

/** A square in a repeat key's row: a blank's number, a number, an operator, `=` or `.` for an empty square. */
const REPEAT_KEY_SQUARE = /\?[1-9]\d?|[1-9]\d?|[-+*/=.]/g;

/** The puzzle a repeat key spells out (how a pool line is written). Throws if the key isn't exactly a puzzle's. */
export function puzzleFromRepeatKey(repeatKey: string): NumberCrossPuzzle {
  const puzzle = parsePuzzle(definitionFromRepeatKey(repeatKey));
  if (!puzzle || repeatKeyOf(puzzle) !== repeatKey) throw new Error(`Not a Number Cross repeat key: "${repeatKey}"`);
  return puzzle;
}

/**
 * The size, grid and blanks a repeat key spells out, read square by square and not checked: `puzzleFromRepeatKey`
 * checks them, and tests use it to write grids that break the rules.
 */
export function definitionFromRepeatKey(repeatKey: string): { size: string; grid: Square[][]; blanks: Cell[] } {
  const [size = "", ...rows] = repeatKey.split(" ");
  const blanks: Cell[] = [];
  const grid = rows.map((row, rowIndex) =>
    (row.match(REPEAT_KEY_SQUARE) ?? []).map((token, column): Square => {
      if (token === ".") return null;
      if (token.startsWith("?")) blanks.push([rowIndex, column]);
      const number = Number(token.replace("?", ""));
      return Number.isNaN(number) ? (token as Square) : number;
    }),
  );
  return { size, grid, blanks };
}

/**
 * The size of the puzzle for a date (`YYYY-MM-DD`), from the weekday of the date itself: Monday and Tuesday small,
 * Wednesday to Friday medium, Saturday and Sunday large. Throws if it isn't a date.
 */
export function sizeOn(date: string): Size {
  return SIZE_BY_WEEKDAY[weekdayOf(date)]!;
}

/** Indexed by `getUTCDay()`: Sunday first. */
const SIZE_BY_WEEKDAY: readonly Size[] = ["large", "small", "small", "medium", "medium", "medium", "large"];

/** The layout, or undefined if the grid's squares, equations or blanks break the rules `parsePuzzle` lists. */
function workOutLayout(puzzle: NumberCrossPuzzle): Layout | undefined {
  const { grid, blanks } = puzzle;
  if (!numbersSitOnTheLattice(grid) || !reachesEveryEdge(grid)) return undefined;
  const equations = findEquations(grid);
  if (!equations) return undefined;
  const equationsByCell = new Map<number, Equation[]>();
  for (const equation of equations) {
    for (const cell of equation.numbers) {
      const through = equationsByCell.get(keyOf(cell)) ?? [];
      equationsByCell.set(keyOf(cell), [...through, equation]);
    }
  }
  if (!everyNumberIsInAnEquation(grid, equationsByCell) || !areConnected(equations, equationsByCell)) return undefined;
  if (blanks.length === 0) return undefined;
  const blankIndexByCell = new Map<number, number>();
  for (const [index, blank] of blanks.entries()) {
    if (typeof grid[blank[0]]?.[blank[1]] !== "number" || blankIndexByCell.has(keyOf(blank))) return undefined;
    blankIndexByCell.set(keyOf(blank), index);
  }
  const bank = blanks.map((blank) => numberAt(puzzle, blank)).toSorted((a, b) => a - b);
  return { equations, equationsByCell, blankIndexByCell, bank };
}

/**
 * Numbers only at an even row and an even column, so equations start on even rows and columns and never touch except
 * where they cross. (Connected equations that reach the top and left edges always sit there; this says so outright.)
 */
function numbersSitOnTheLattice(grid: readonly (readonly Square[])[]): boolean {
  return grid.every((squares, row) =>
    squares.every((square, column) => typeof square !== "number" || (row % 2 === 0 && column % 2 === 0)),
  );
}

/** Something on the top and bottom rows and in the first and last columns, so the grid is centred with no empty margin. */
function reachesEveryEdge(grid: readonly (readonly Square[])[]): boolean {
  const last = grid.length - 1;
  const filled = (square: Square | undefined) => square !== null && square !== undefined;
  return (
    grid[0]!.some(filled) &&
    grid[last]!.some(filled) &&
    grid.some((squares) => filled(squares[0])) &&
    grid.some((squares) => filled(squares[last]))
  );
}

/**
 * Every run of two or more filled squares, across and down, read as an equation; undefined if any run isn't a true
 * five-square equation, or if an operator or equals sign is in no equation or in two.
 */
function findEquations(grid: readonly (readonly Square[])[]): Equation[] | undefined {
  const width = grid.length;
  const lines = (direction: Equation["direction"]) =>
    Array.from({ length: width }, (_line, line) =>
      Array.from({ length: width }, (_along, along): Cell => (direction === "across" ? [line, along] : [along, line])),
    );
  const equations: Equation[] = [];
  const symbolUses = new Map<number, number>();
  for (const direction of ["across", "down"] as const) {
    for (const run of lines(direction).flatMap((line) => runsOfFilledSquares(grid, line))) {
      const equation = equationIn(grid, run, direction);
      if (!equation) return undefined;
      equations.push(equation);
      for (const symbol of [run[1]!, run[3]!]) symbolUses.set(keyOf(symbol), (symbolUses.get(keyOf(symbol)) ?? 0) + 1);
    }
  }
  const symbolCount = grid.flat().filter((square) => square !== null && typeof square !== "number").length;
  const everySymbolInOneEquation =
    symbolUses.size === symbolCount && [...symbolUses.values()].every((uses) => uses === 1);
  return everySymbolInOneEquation ? equations : undefined;
}

/** The runs of two or more filled squares along one row or column. */
function runsOfFilledSquares(grid: readonly (readonly Square[])[], line: readonly Cell[]): Cell[][] {
  const runs: Cell[][] = [];
  let run: Cell[] = [];
  for (const cell of [...line, undefined]) {
    if (cell && grid[cell[0]]![cell[1]] !== null) {
      run.push(cell);
      continue;
    }
    if (run.length >= 2) runs.push(run);
    run = [];
  }
  return runs;
}

function equationIn(
  grid: readonly (readonly Square[])[],
  run: readonly Cell[],
  direction: Equation["direction"],
): Equation | undefined {
  if (run.length !== 5) return undefined;
  const [a, operator, b, equals, c] = run.map(([row, column]) => grid[row]![column]!);
  if (typeof a !== "number" || typeof b !== "number" || typeof c !== "number") return undefined;
  if (!isOperator(operator) || equals !== "=" || applyOperator(a, operator, b) !== c) return undefined;
  return { direction, numbers: [run[0]!, run[2]!, run[4]!], operator };
}

function everyNumberIsInAnEquation(grid: readonly (readonly Square[])[], equationsByCell: Map<number, Equation[]>) {
  return grid.every((squares, row) =>
    squares.every((square, column) => typeof square !== "number" || equationsByCell.has(keyOf([row, column]))),
  );
}

/** True when every equation can be reached from the first through the numbers they share. */
function areConnected(equations: readonly Equation[], equationsByCell: Map<number, Equation[]>): boolean {
  if (equations.length === 0) return false;
  const reached = new Set<Equation>([equations[0]!]);
  const toVisit = [equations[0]!];
  for (let equation = toVisit.pop(); equation; equation = toVisit.pop()) {
    for (const neighbour of equation.numbers.flatMap((cell) => equationsByCell.get(keyOf(cell))!)) {
      if (reached.has(neighbour)) continue;
      reached.add(neighbour);
      toVisit.push(neighbour);
    }
  }
  return reached.size === equations.length;
}

/** A cell as one number, for looking it up in a map. */
function keyOf([row, column]: Cell): number {
  return row * LARGEST_GRID_SIZE + column;
}

function isSize(value: unknown): value is Size {
  return SIZES.includes(value as Size);
}

function isOperator(value: unknown): value is Operator {
  return OPERATORS.includes(value as Operator);
}

function isSquare(value: unknown): value is Square {
  if (value === null || value === "=" || isOperator(value)) return true;
  return isGridNumber(value);
}

/** A whole number from 1 to 99, as every number in the grid is. */
export function isGridNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SMALLEST_NUMBER && value <= LARGEST_NUMBER;
}

function isGridOf(width: number, value: unknown): value is Square[][] {
  return (
    Array.isArray(value) &&
    value.length === width &&
    value.every((row) => Array.isArray(row) && row.length === width && row.every(isSquare))
  );
}

function isCellWithin(width: number, cell: readonly unknown[]): cell is Cell {
  return (
    cell.length === 2 &&
    cell.every((index) => Number.isInteger(index) && (index as number) >= 0 && (index as number) < width)
  );
}

/** True when a move's cell could be on a grid of any size; whether it's one of the puzzle's blanks is up to the rules. */
export function isOnLargestGrid(cell: readonly unknown[]): cell is Cell {
  return isCellWithin(LARGEST_GRID_SIZE, cell);
}
