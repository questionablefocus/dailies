import { type Cell, CELL_COUNT, GRID_SIZE, UNIT_COUNT, UNITS_OF_CELL } from "../../games/sudoku/puzzle";

/** A set of digits 1–9 as a bitmask: bit 0 for 1, up to bit 8 for 9. */
export type DigitSet = number;

export const ALL_DIGITS: DigitSet = 0x1ff;

export function digitBit(digit: number): DigitSet {
  return 1 << (digit - 1);
}

export function digitsIn(set: DigitSet): number[] {
  const digits: number[] = [];
  for (let digit = 1; digit <= GRID_SIZE; digit++) if (set & digitBit(digit)) digits.push(digit);
  return digits;
}

export function sizeOf(set: number): number {
  let size = 0;
  for (let rest = set; rest !== 0; rest &= rest - 1) size++;
  return size;
}

const ALL_CELLS: readonly Cell[] = Array.from({ length: CELL_COUNT }, (_, cell) => cell);

/** The 27 units' cells: rows 0–8, columns 9–17 and boxes 18–26, as numbered by `UNITS_OF_CELL`. */
export const UNITS: readonly (readonly Cell[])[] = Array.from({ length: UNIT_COUNT }, (_, unit) =>
  ALL_CELLS.filter((cell) => UNITS_OF_CELL[cell]!.includes(unit)),
);

export const ROWS = UNITS.slice(0, GRID_SIZE);
export const COLUMNS = UNITS.slice(GRID_SIZE, 2 * GRID_SIZE);
export const BOXES = UNITS.slice(2 * GRID_SIZE);

/** The 20 other cells sharing a row, column or box with each cell. */
export const PEERS: readonly (readonly Cell[])[] = Array.from({ length: CELL_COUNT }, (_, cell) => [
  ...new Set(UNITS_OF_CELL[cell]!.flatMap((unit) => UNITS[unit]!).filter((peer) => peer !== cell)),
]);

export function sees(first: Cell, second: Cell): boolean {
  return first !== second && UNITS_OF_CELL[first]!.some((unit) => UNITS_OF_CELL[second]!.includes(unit));
}

/**
 * A grid being solved: each cell's digit (0 when empty) and, for an empty cell, the digits it could still take (its
 * pencil marks, with every digit a peer holds already taken out). A filled cell has no candidates.
 */
export interface CandidateGrid {
  digits: number[];
  candidates: DigitSet[];
}

/** A grid that can only be read, such as the one a technique looks at to find a step. */
export interface ReadonlyCandidateGrid {
  readonly digits: readonly number[];
  readonly candidates: readonly DigitSet[];
}

const GIVENS = new RegExp(`^[0-9]{${CELL_COUNT}}$`);

/** The grid for 81 givens (0 = empty), or undefined if they aren't 81 digits or two of them clash. */
export function candidateGridOf(givens: string): CandidateGrid | undefined {
  if (!GIVENS.test(givens)) return undefined;
  const grid: CandidateGrid = {
    digits: Array<number>(CELL_COUNT).fill(0),
    candidates: Array<DigitSet>(CELL_COUNT).fill(ALL_DIGITS),
  };
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const digit = Number(givens[cell]);
    if (digit === 0) continue;
    if (!(grid.candidates[cell]! & digitBit(digit))) return undefined;
    place(grid, cell, digit);
  }
  return grid;
}

export function copyOf(grid: ReadonlyCandidateGrid): CandidateGrid {
  return { digits: [...grid.digits], candidates: [...grid.candidates] };
}

/** Fills a cell, taking its digit out of every peer's candidates. */
export function place(grid: CandidateGrid, cell: Cell, digit: number) {
  grid.digits[cell] = digit;
  grid.candidates[cell] = 0;
  for (const peer of PEERS[cell]!) grid.candidates[peer]! &= ~digitBit(digit);
}

/** Takes digits out of a cell's candidates, saying whether that changed anything. */
export function eliminate(grid: CandidateGrid, cell: Cell, digits: DigitSet): boolean {
  const before = grid.candidates[cell]!;
  grid.candidates[cell] = before & ~digits;
  return grid.candidates[cell] !== before;
}

export function isFull(grid: ReadonlyCandidateGrid): boolean {
  return grid.digits.every((digit) => digit !== 0);
}

/** An empty cell nothing can go in: the givens and the steps so far can't lead to a solution. */
export function isBroken(grid: ReadonlyCandidateGrid): boolean {
  return grid.digits.some((digit, cell) => digit === 0 && grid.candidates[cell] === 0);
}

export function digitsString(grid: ReadonlyCandidateGrid): string {
  return grid.digits.join("");
}
