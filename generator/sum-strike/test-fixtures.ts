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
  const grid = puzzle.grid.map((row) => [...row]);
  for (const [row, column] of swappableBlockIn(puzzle.solution)) grid[row]![column] = 5;
  return { grid, solution: puzzle.solution };
}

/** Two valid Sum Strike pool puzzles (from `data/sum-strike/pool.txt`) for fast, deterministic unit tests. */
export const VALID_POOL_PUZZLE_1 =
  "5893135195896488549851129439571122519224784245151 1111100101100100001101011011101011010010111010010";

export const VALID_POOL_PUZZLE_2 =
  "8328423824948295488246175521628468521166466583639 1010000001000010100001100111001110111111010111001";

/** A puzzle with exactly one solution that line-by-line deduction can't find: a player would have to guess. */
export const NEEDS_A_GUESS =
  "5265389947286864579691175598976759738662569214134 1101010110001100011101110001001100110100100100010";

/** A puzzle with exactly one solution that line-by-line deduction finds, but only in its fourth sweep. */
export const NEEDS_FOUR_SWEEPS =
  "9251112472196569844225754757273165383227476967564 1011001101101101100110111001010010011010010001100";
