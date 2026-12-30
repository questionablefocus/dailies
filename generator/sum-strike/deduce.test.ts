import { describe, expect, it } from "vitest";

import { puzzleFromRepeatKey } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool } from "./build-pool";
import { lineDeductionSweeps } from "./deduce";
import { countSolutions } from "./solver";
import { NEEDS_A_GUESS, NEEDS_FOUR_SWEEPS } from "./test-fixtures";
import { MAX_DEDUCTION_SWEEPS } from "./validate";

describe("Solving a Sum Strike puzzle line by line, without guessing", () => {
  it("settles every cell of a pool puzzle", () => {
    const [puzzle] = buildSumStrikePool(1);

    expect(lineDeductionSweeps(puzzle!)).toBeLessThanOrEqual(MAX_DEDUCTION_SWEEPS);
  });

  it("gets stuck on a puzzle whose one solution can only be found by guessing", () => {
    const puzzle = puzzleFromRepeatKey(NEEDS_A_GUESS);

    expect(countSolutions(puzzle).count).toBe(1);
    expect(lineDeductionSweeps(puzzle)).toBeUndefined();
  });

  it("counts the sweeps through every row and then every column that it takes to settle every cell", () => {
    expect(lineDeductionSweeps(puzzleFromRepeatKey(NEEDS_FOUR_SWEEPS))).toBe(4);
  });
});
