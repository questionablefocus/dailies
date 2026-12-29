import { describe, expect, it } from "vitest";

import { columnTargets, rowTargets, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { strikePuzzle } from "../../games/sum-strike/test-puzzles";
import { countSolutions } from "./solver";

function solve(puzzle: SumStrikePuzzle) {
  return countSolutions(puzzle.grid, rowTargets(puzzle), columnTargets(puzzle));
}

/** `strikePuzzle` with a 2×2 block of equal digits kept on one diagonal: swapping diagonals meets the same targets. */
function withSwappableBlock(): SumStrikePuzzle {
  const grid = strikePuzzle.grid.map((row) => [...row]);
  const solution = strikePuzzle.solution.map((row) => [...row]);
  for (const [row, column] of [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ] as const) {
    grid[row]![column] = 5;
    solution[row]![column] = row === column;
  }
  return { grid, solution };
}

describe("Solving a Strikeout grid", () => {
  it("finds a keep/strike pattern that meets every target", () => {
    const { count, first } = solve(strikePuzzle);

    expect(count).toBeGreaterThanOrEqual(1);
    expect(rowTargets({ grid: strikePuzzle.grid, solution: first! })).toEqual(rowTargets(strikePuzzle));
    expect(columnTargets({ grid: strikePuzzle.grid, solution: first! })).toEqual(columnTargets(strikePuzzle));
  });

  it("finds a second solution when two equal cells can swap", () => {
    expect(solve(withSwappableBlock()).count).toBe(2);
  });

  it("finds nothing when no pattern meets the targets", () => {
    const targets = Array<number>(7).fill(1000);

    expect(countSolutions(strikePuzzle.grid, targets, targets)).toEqual({ count: 0, first: undefined });
  });
});
