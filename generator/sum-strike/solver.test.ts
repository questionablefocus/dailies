import { describe, expect, it } from "vitest";

import { targetsOf } from "../../games/sum-strike/puzzle";
import { strikePuzzle } from "../../games/sum-strike/test-puzzles";
import { countSolutions, countSolutionsFor } from "./solver";
import { withSwappableBlock } from "./test-fixtures";

describe("Solving a Sum Strike grid", () => {
  it("finds a keep/strike pattern that meets every target", () => {
    const { count, first } = countSolutions(strikePuzzle);

    expect(count).toBeGreaterThanOrEqual(1);
    expect(targetsOf({ grid: strikePuzzle.grid, solution: first! })).toEqual(targetsOf(strikePuzzle));
  });

  it("finds a second solution when two equal cells can swap", () => {
    expect(countSolutions(withSwappableBlock(strikePuzzle)).count).toBe(2);
  });

  it("finds nothing when no pattern meets the targets", () => {
    const targets = Array<number>(7).fill(1000);

    expect(countSolutionsFor(strikePuzzle.grid, targets, targets)).toEqual({ count: 0, first: undefined });
  });
});
