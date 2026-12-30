import { CELL_COUNT } from "../../games/sudoku/puzzle";
import { type CandidateGrid, candidateGridOf, digitBit, digitsIn, digitsString, PEERS, sizeOf } from "./candidates";

/** How many solutions a grid has (stopping at `limit`), and the first one found, as 81 digits. */
export interface SolutionCount {
  count: number;
  first: string | undefined;
}

/** Two solutions are enough to tell a puzzle with one solution from one with several. */
export const ENOUGH_TO_TELL_UNIQUE = 2;

/**
 * Counts the solutions of 81 givens (0 = empty), up to `limit`, by trying every candidate of the empty cell with the
 * fewest, and dropping a branch as soon as an empty cell has none left. Exhaustive, unlike the human-technique solver,
 * so it proves a puzzle has exactly one solution.
 */
export function countSolutions(givens: string, limit = ENOUGH_TO_TELL_UNIQUE): SolutionCount {
  const grid = candidateGridOf(givens);
  const result: SolutionCount = { count: 0, first: undefined };
  if (grid) search(grid, result, limit);
  return result;
}

function search(grid: CandidateGrid, result: SolutionCount, limit: number) {
  const cell = emptyCellWithFewestCandidates(grid);
  if (cell === undefined) {
    result.count += 1;
    result.first ??= digitsString(grid);
    return;
  }
  for (const digit of digitsIn(grid.candidates[cell]!)) {
    if (result.count >= limit) return;
    const next = fill(grid, cell, digit);
    if (next) search(next, result, limit);
  }
}

/** The empty cell with the fewest candidates (a dead end if that is none), or undefined when the grid is full. */
function emptyCellWithFewestCandidates(grid: CandidateGrid): number | undefined {
  let best: number | undefined;
  let fewest = Infinity;
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (grid.digits[cell] !== 0) continue;
    const size = sizeOf(grid.candidates[cell]!);
    if (size < fewest) {
      best = cell;
      fewest = size;
    }
  }
  return best;
}

/** A copy of the grid with the digit placed, or undefined if that leaves a peer with nothing it can take. */
function fill(grid: CandidateGrid, cell: number, digit: number): CandidateGrid | undefined {
  const next: CandidateGrid = { digits: [...grid.digits], candidates: [...grid.candidates] };
  next.digits[cell] = digit;
  next.candidates[cell] = 0;
  for (const peer of PEERS[cell]!) {
    if (next.digits[peer] !== 0) continue;
    next.candidates[peer]! &= ~digitBit(digit);
    if (next.candidates[peer] === 0) return undefined;
  }
  return next;
}
