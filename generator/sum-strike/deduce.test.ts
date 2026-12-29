import { describe, expect, it } from "vitest";

import { puzzleFromRepeatKey } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool } from "./build-pool";
import { solvesByLineDeduction } from "./deduce";
import { countSolutions } from "./solver";
import { NEEDS_A_GUESS } from "./test-fixtures";

describe("Solving a Strikeout puzzle line by line, without guessing", () => {
  it("settles every cell of a pool puzzle", () => {
    const [puzzle] = buildSumStrikePool(1);

    expect(solvesByLineDeduction(puzzle!)).toBe(true);
  });

  it("gets stuck on a puzzle whose one solution can only be found by guessing", () => {
    const puzzle = puzzleFromRepeatKey(NEEDS_A_GUESS);

    expect(countSolutions(puzzle).count).toBe(1);
    expect(solvesByLineDeduction(puzzle)).toBe(false);
  });
});
