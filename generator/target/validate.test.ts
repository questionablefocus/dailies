import { describe, expect, it } from "vitest";

import { repeatKeyOf } from "../../games/target/puzzle";
import { puzzle803, step } from "../../games/target/test-puzzles";
import { generateTargetPuzzle } from "./generate";
import { buildTargetPool, formatTargetPool, readTargetPool } from "./pool";
import { findPoolPuzzleProblems, validateTargetPuzzle } from "./validate";

const nothingUsed = { usedRepeatKeys: new Set<string>() };

/** 100 × 8 = 800, 7 + 2 = 9, 9 ÷ 3 = 3, 800 + 3 = 803: five numbers where three do. */
const fiveNumberSolution = [step(0, "*", 1), step(2, "+", 5), step(7, "/", 4), step(6, "+", 8)];

describe("Validating a Target puzzle before publishing", () => {
  it("finds nothing wrong with a dealable puzzle whose solution makes the target with par numbers", () => {
    expect(validateTargetPuzzle(puzzle803, nothingUsed)).toEqual([]);
  });

  it("refuses a definition that isn't a Target puzzle", () => {
    expect(validateTargetPuzzle({ numbers: [1, 2, 3] }, nothingUsed)).toHaveLength(1);
  });

  it("refuses numbers that can't be dealt", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, numbers: [100, 8, 5, 5, 5, 2] }, nothingUsed);

    expect(problems).toContainEqual(expect.stringContaining("can't be dealt"));
  });

  it("refuses a par outside 3 to 5", () => {
    const easy = { ...puzzle803, target: 800, par: 2, solution: [step(0, "*", 1)] };

    expect(validateTargetPuzzle(easy, nothingUsed)).toEqual(["par 2 is outside 3–5"]);
  });

  it("refuses a solution that doesn't make the target", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, target: 804 }, nothingUsed);

    expect(problems).toEqual(["solution makes 803, not 804"]);
  });

  it("refuses a solution the rules refuse", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, solution: [step(0, "*", 0)] }, nothingUsed);

    expect(problems).toEqual(["solution step 1 is refused: same_number"]);
  });

  it("refuses a solution that uses more numbers than the par", () => {
    const problems = validateTargetPuzzle({ ...puzzle803, solution: fiveNumberSolution }, nothingUsed);

    expect(problems).toEqual(["solution uses 5 numbers, not par 3"]);
  });

  it("refuses numbers and a target that have been used before", () => {
    const used = { usedRepeatKeys: new Set([repeatKeyOf(puzzle803)]) };

    expect(validateTargetPuzzle(puzzle803, used)).toEqual(['numbers and target "2 3 5 7 8 100 → 803" used before']);
  });

  it("catches, in CI, a par that the solver can beat", () => {
    const claimedPar5 = { ...puzzle803, par: 5, solution: fiveNumberSolution };

    expect(validateTargetPuzzle(claimedPar5, nothingUsed)).toEqual([]);
    expect(findPoolPuzzleProblems(claimedPar5)).toEqual(["par must be 3, got 5"]);
  });
});

describe("Picking a Target puzzle from the pool", () => {
  const pool = readTargetPool(formatTargetPool(buildTargetPool(5)));

  it("always picks the same puzzle for the same seed", () => {
    const first = generateTargetPuzzle("seed", pool, new Set());

    expect(generateTargetPuzzle("seed", pool, new Set())).toEqual(first);
    expect(validateTargetPuzzle(first, nothingUsed)).toEqual([]);
  });

  it("never picks a puzzle used before, and runs out once every one is used", () => {
    const usedAllButOne = new Set(pool.repeatKeys.slice(1));

    expect(generateTargetPuzzle("seed", pool, usedAllButOne)).toEqual(pool.puzzleFor(pool.repeatKeys[0]!));
    expect(generateTargetPuzzle("seed", pool, new Set(pool.repeatKeys))).toBeUndefined();
  });
});
