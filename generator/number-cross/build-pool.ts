import {
  applyOperator,
  blankIndexOf,
  type Cell,
  equationsOf,
  GRID_SIZE_BY_SIZE,
  isGridNumber,
  type NumberCrossPuzzle,
  numberAt,
  type Operator,
  OPERATORS,
  parsePuzzle,
  repeatKeyOf,
  type Size,
  SIZES,
  type Square,
} from "../../games/number-cross/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
import { countSolutions, solveByDeduction } from "./solver";
import { SHAPE_PROBLEM } from "./validate";

/** How many equations and blanks a puzzle of each size has, both inclusive (PLAN §1.2). */
export const SIZE_BOUNDS: Readonly<Record<Size, { equations: Range; blanks: Range }>> = {
  small: { equations: { min: 3, max: 4 }, blanks: { min: 3, max: 4 } },
  medium: { equations: { min: 5, max: 6 }, blanks: { min: 5, max: 7 } },
  large: { equations: { min: 8, max: 10 }, blanks: { min: 9, max: 12 } },
};

interface Range {
  min: number;
  max: number;
}

/** Six years of daily puzzles: small on two days a week, medium on three and large on two. */
export const POOL_SIZES: Readonly<Record<Size, number>> = { small: 626, medium: 939, large: 626 };

/** The seed the pool is built from, so `pnpm puzzles:build-number-cross-pool` always builds the same pool. */
export const POOL_SEED = "number-cross-pool:v1";

/** How many sets of blanks the builder tries on one filled grid before making another. */
const BLANK_TRIES = 30;

/**
 * Builds puzzles for the pool, offline only (it runs the solver). Each comes from its own random layout and numbers,
 * never from another puzzle (no rotating, reflecting or transposing): a layout of equations on the lattice, filled with
 * numbers, then random blanks, kept only if it fits the pool's rules (see `findPoolPuzzleProblems`). Sizes take turns,
 * skipping those already full.
 */
export function buildNumberCrossPool(sizes: Readonly<Record<Size, number>>, seed: string): NumberCrossPuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: NumberCrossPuzzle[] = [];
  const counts: Record<Size, number> = { small: 0, medium: 0, large: 0 };
  const repeatKeys = new Set<string>();
  for (let turn = 0; SIZES.some((size) => counts[size] < sizes[size]); turn++) {
    const size = SIZES[turn % SIZES.length]!;
    if (counts[size] >= sizes[size]) continue;
    const puzzle = makePuzzle(size, random);
    if (!puzzle || repeatKeys.has(repeatKeyOf(puzzle))) continue;
    repeatKeys.add(repeatKeyOf(puzzle));
    counts[size] += 1;
    puzzles.push(puzzle);
  }
  return puzzles;
}

/** One puzzle of the size from a fresh layout and numbers, or undefined if none of its sets of blanks fit. */
function makePuzzle(size: Size, random: Random): NumberCrossPuzzle | undefined {
  const width = GRID_SIZE_BY_SIZE[size];
  const { equations } = SIZE_BOUNDS[size];
  const layout = randomLayout(width, between(equations, random), random);
  const grid = layout && fillLayout(width, layout, random);
  if (!grid) return undefined;
  const numberCells = grid.flatMap((squares, row) =>
    squares.flatMap((square, column): Cell[] => (typeof square === "number" ? [[row, column]] : [])),
  );
  for (let tries = 0; tries < BLANK_TRIES; tries++) {
    const blankCount = between(SIZE_BOUNDS[size].blanks, random);
    if (blankCount >= numberCells.length) return undefined;
    const blanks = shuffled([...numberCells], random).slice(0, blankCount);
    const puzzle = parsePuzzle({ size, grid, blanks });
    if (puzzle && findPoolPuzzleProblems(puzzle).length === 0) return puzzle;
  }
  return undefined;
}

/** An equation's place on the grid: where `a` is and which way it reads. */
interface Slot {
  row: number;
  column: number;
  direction: "across" | "down";
}

function cellsOf({ row, column, direction }: Slot): Cell[] {
  return [0, 1, 2, 3, 4].map((step): Cell => (direction === "across" ? [row, column + step] : [row + step, column]));
}

function numberCellsOf(slot: Slot): Cell[] {
  return cellsOf(slot).filter((_cell, step) => step % 2 === 0);
}

/**
 * A random connected set of equation slots on the lattice (starting on even rows and columns), each crossing one
 * already placed at a number, with at most one across a row and one down a column, so equations never run into each
 * other. Undefined if it doesn't reach every edge or can't grow to the count.
 */
function randomLayout(width: number, count: number, random: Random): Slot[] | undefined {
  const slots: Slot[] = [];
  for (let row = 0; row < width; row += 2) {
    for (let column = 0; column + 4 < width; column += 2) {
      slots.push({ row, column, direction: "across" }, { row: column, column: row, direction: "down" });
    }
  }
  const layout = [pick(slots, random)];
  while (layout.length < count) {
    const used = new Set(layout.flatMap(numberCellsOf).map(String));
    const choices = slots.filter(
      (slot) =>
        !layout.includes(slot) &&
        numberCellsOf(slot).some((cell) => used.has(String(cell))) &&
        !layout.some((placed) => placed.direction === slot.direction && lineOf(placed) === lineOf(slot)),
    );
    if (choices.length === 0) return undefined;
    layout.push(pick(choices, random));
  }
  const cells = layout.flatMap(cellsOf);
  const reaches = (axis: 0 | 1, at: number) => cells.some((cell) => cell[axis] === at);
  const edges = reaches(0, 0) && reaches(0, width - 1) && reaches(1, 0) && reaches(1, width - 1);
  return edges ? layout : undefined;
}

function lineOf(slot: Slot): number {
  return slot.direction === "across" ? slot.row : slot.column;
}

/**
 * Fills a layout with numbers, one equation at a time in the order they were placed, each taking a random operator
 * then random numbers that agree with those its crossings already settled; undefined if an equation can't be filled.
 */
function fillLayout(width: number, layout: readonly Slot[], random: Random): Square[][] | undefined {
  const grid: Square[][] = Array.from({ length: width }, () => Array<Square>(width).fill(null));
  for (const slot of layout) {
    const [a, symbol, b, equals, c] = cellsOf(slot);
    const settled = [a!, b!, c!].map(([row, column]) => grid[row]![column] as number | null);
    const filled = shuffled([...OPERATORS], random)
      .map((operator) => ({ operator, choices: equationsAgreeing(operator, settled) }))
      .find(({ choices }) => choices.length > 0);
    if (!filled) return undefined;
    const numbers = pick(filled.choices, random);
    for (const [index, [row, column]] of [a!, b!, c!].entries()) grid[row]![column] = numbers[index]!;
    grid[symbol![0]]![symbol![1]] = filled.operator;
    grid[equals![0]]![equals![1]] = "=";
  }
  return grid;
}

/** Every `[a, b, c]` with `a op b = c` that keeps the numbers already settled (null where open) and isn't dull. */
function equationsAgreeing(operator: Operator, [a, b, c]: readonly (number | null)[]): [number, number, number][] {
  const choices: [number, number, number][] = [];
  for (const left of a === null ? GRID_NUMBERS : [a!]) {
    for (const right of b === null ? GRID_NUMBERS : [b!]) {
      const result = applyOperator(left, operator, right);
      if (!isGridNumber(result) || (c !== null && result !== c) || isDull(left, operator, right)) continue;
      choices.push([left, right, result]);
    }
  }
  return choices;
}

const GRID_NUMBERS = Array.from({ length: 99 }, (_, index) => index + 1);

/** `× 1`, `1 ×`, `÷ 1` and `a ÷ a` make dull equations, and extra solutions. */
function isDull(left: number, operator: Operator, right: number): boolean {
  if (operator === "*") return left === 1 || right === 1;
  if (operator === "/") return right === 1 || left === right;
  return false;
}

/**
 * What makes a puzzle unfit for the pool: its shape, equations or blanks outside its size's bounds, an equation with
 * no blank, a dull equation, a solution that isn't the only one (by the exhaustive search), or a puzzle the deduction
 * can't solve without guessing. The builder keeps only puzzles with no problems, and CI runs this over every pool
 * puzzle.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const equations = equationsOf(puzzle);
  const { equations: equationBounds, blanks: blankBounds } = SIZE_BOUNDS[puzzle.size];
  if (!isWithin(equations.length, equationBounds)) return [`has ${equations.length} equations, too many or too few`];
  if (!isWithin(puzzle.blanks.length, blankBounds)) return [`has ${puzzle.blanks.length} blanks, too many or too few`];
  if (!equations.every((equation) => equation.numbers.some((cell) => blankIndexOf(puzzle, cell) !== undefined))) {
    return ["has an equation with no blank"];
  }
  const numbersOf = (cells: readonly Cell[]) => cells.map((cell) => numberAt(puzzle, cell));
  if (equations.some(({ numbers, operator }) => isDull(numbersOf(numbers)[0]!, operator, numbersOf(numbers)[1]!))) {
    return ["has a dull equation (× 1, ÷ 1 or a ÷ a)"];
  }
  const solutions = countSolutions(puzzle);
  if (solutions !== 1) return [`has ${solutions === 0 ? "no" : "more than one"} solution`];
  const deduced = solveByDeduction(puzzle);
  const width = puzzle.grid.length;
  if (!deduced) return ["can't be solved without guessing"];
  if (puzzle.blanks.some((cell) => deduced[cell[0] * width + cell[1]] !== numberAt(puzzle, cell))) {
    return ["deduction found another solution"];
  }
  return [];
}

function isWithin(value: number, { min, max }: Range): boolean {
  return value >= min && value <= max;
}

function between({ min, max }: Range, random: Random): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]!;
}

function shuffled<T>(items: T[], random: Random): T[] {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
  return items;
}
