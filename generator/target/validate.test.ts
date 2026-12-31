import { describe, expect, it } from "vitest";

import { repeatKeyOf } from "../../games/target/puzzle";
import { puzzle803, step } from "../../games/target/test-puzzles";
import { buildTargetPool, findPoolPuzzleProblems } from "./build-pool";
import { formatTargetPool, readTargetPool } from "./pool";
import { SHAPE_PROBLEM, validateTargetPuzzle, validateTargetPuzzleFromPool } from "./validate";

const nothingUsed = { usedRepeatKeys: new Set<string>() };

/** 100 × 8 = 800, 7 + 2 = 9, 9 ÷ 3 = 3, 800 + 3 = 803: five numbers where three do. */
const fiveNumberSolution = [step(0, "*", 1), step(2, "+", 5), step(7, "/", 4), step(6, "+", 8)];

describe("Validating a Target puzzle before publishing", () => {
  it("finds nothing wrong with a dealable puzzle whose solution makes the target with par numbers", () => {
    expect(validateTargetPuzzle(puzzle803, nothingUsed)).toEqual([]);
  });

  it("refuses a definition that isn't a Target puzzle", () => {
    expect(validateTargetPuzzle({ numbers: [1, 2, 3] }, nothingUsed)).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses numbers that can't be dealt", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, numbers: [100, 8, 5, 5, 5, 2] }, nothingUsed);

    expect(problems).toContainEqual(expect.stringContaining("can't be dealt"));
  });

  it("refuses a par outside 3 to 5", () => {
    const easy = { ...puzzle803, target: 800, par: 2, solution: [step(0, "*", 1)] };

    expect(validateTargetPuzzle(easy, nothingUsed)).toContainEqual(expect.stringMatching(/par 2.*outside 3–5/));
  });

  it("refuses a solution that doesn't make the target", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, target: 804 }, nothingUsed);

    expect(problems).toContainEqual(expect.stringMatching(/makes 803, not 804/));
  });

  it("refuses a solution the rules refuse", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, solution: [step(0, "*", 0)] }, nothingUsed);

    expect(problems).toContainEqual(expect.stringMatching(/step 1.*same_number/));
  });

  it("refuses a solution that uses more numbers than the par", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, solution: fiveNumberSolution }, nothingUsed);

    expect(problems).toContainEqual(expect.stringMatching(/uses 5 numbers, not par 3/));
  });

  it("refuses numbers and a target that have been used before", () => {
    const used = { usedRepeatKeys: new Set([repeatKeyOf(puzzle803)]) };

    expect(validateTargetPuzzle(puzzle803, used)).toContainEqual(expect.stringMatching(/used before/));
  });

  it("catches, in CI, a par that the solver can beat", () => {
    const claimedPar5 = { ...puzzle803, par: 5, solution: fiveNumberSolution };

    expect(validateTargetPuzzle(claimedPar5, nothingUsed)).toEqual([]);
    expect(findPoolPuzzleProblems(claimedPar5)).toContainEqual(expect.stringMatching(/par must be 3, got 5/));
  });

  it("checks a pool puzzle's shape too, in CI", () => {
    expect(findPoolPuzzleProblems({ ...puzzle803, target: 1003 })).toEqual([SHAPE_PROBLEM]);
  });

  it("stops building with a clear error when maxAttempts is exceeded", () => {
    expect(() => buildTargetPool(1, "test", 0)).toThrow(/after 0 attempts/);
  });
});

describe("Validating a Target puzzle against the pool", () => {
  const pool = readTargetPool(formatTargetPool([puzzle803]));
  const withPool = { pool, usedRepeatKeys: new Set<string>() };

  it("finds nothing wrong with the pool's own puzzle", () => {
    expect(validateTargetPuzzleFromPool(puzzle803, withPool)).toEqual([]);
  });

  it("refuses the pool's numbers and target with another par and solution", () => {
    const claimedPar5 = { ...puzzle803, par: 5, solution: fiveNumberSolution };

    expect(validateTargetPuzzleFromPool(claimedPar5, withPool)).toContainEqual(
      expect.stringMatching(/must be the pool's puzzle/),
    );
  });

  it("refuses numbers and a target that aren't in the pool", () => {
    const notInPool = { ...puzzle803, target: 805, solution: [step(0, "*", 1), step(6, "+", 3)] };

    expect(validateTargetPuzzleFromPool(notInPool, withPool)).toContainEqual(expect.stringMatching(/puzzle pool/));
  });

  it("reports the publishing problems first", () => {
    expect(validateTargetPuzzleFromPool({ numbers: [1] }, withPool)).toEqual([SHAPE_PROBLEM]);
  });
});
