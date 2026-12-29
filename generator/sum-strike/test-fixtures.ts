import type { Cell, SumStrikePuzzle } from "../../games/sum-strike/puzzle";

/**
 * Four cells at the corners of a rectangle, kept on one diagonal and struck on the other. Made equal, the diagonals can
 * swap without changing any row or column sum.
 */
export function swappableBlockIn(solution: readonly (readonly boolean[])[]): Cell[] {
  for (const [top, topRow] of solution.entries()) {
    for (const [bottom, bottomRow] of solution.entries()) {
      for (let left = 0; left < topRow.length; left++) {
        for (let right = 0; right < topRow.length; right++) {
          if (bottom > top && topRow[left] && !topRow[right] && !bottomRow[left] && bottomRow[right]) {
            return [
              [top, left],
              [top, right],
              [bottom, left],
              [bottom, right],
            ];
          }
        }
      }
    }
  }
  throw new Error("The puzzle has no rectangle to swap");
}

/** The puzzle with a swappable block of 5s, so its solution is no longer the only one. */
export function withSwappableBlock(puzzle: SumStrikePuzzle): SumStrikePuzzle {
  const grid = structuredClone(puzzle.grid);
  for (const [row, column] of swappableBlockIn(puzzle.solution)) grid[row]![column] = 5;
  return { grid, solution: puzzle.solution };
}

/** A puzzle with exactly one solution that line-by-line deduction can't find: a player would have to guess. */
export const NEEDS_A_GUESS =
  "5554658262325121497268898625122296998195779194932 1011111100100101010111001001110111111001100110011";
