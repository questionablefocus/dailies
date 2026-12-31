import { beforeAll, describe, expect, it } from "vitest";

import { type NumberCrossPuzzle, repeatKeyOf, SIZES } from "../../games/number-cross/puzzle";
import { buildNumberCrossPool, findPoolPuzzleProblems, POOL_SEED, POOL_SIZES } from "../number-cross/build-pool";
import { formatNumberCrossPool, NUMBER_CROSS_POOL_PATH, readNumberCrossPool } from "../number-cross/pool";
import { diskDataFiles } from "./disk-data-files";

/** Days a year each size is the daily: small and large two days a week, medium three. */
const DAYS_A_YEAR = { small: 2 * 52, medium: 3 * 52, large: 2 * 52 };

let poolFile: string;
let puzzles: NumberCrossPuzzle[];

beforeAll(async () => {
  poolFile = await diskDataFiles.read(NUMBER_CROSS_POOL_PATH);
  const pool = readNumberCrossPool(poolFile);
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
});

describe("the Number Cross puzzle pool", () => {
  it("is exactly what the builder makes from its seed, else run `pnpm puzzles:build-number-cross-pool`", () => {
    // Compared as a boolean: a diff of the whole pool would drown the test output.
    expect(formatNumberCrossPool(buildNumberCrossPool(POOL_SIZES, POOL_SEED)) === poolFile).toBe(true);
  }, 60_000);

  it("holds only puzzles in their size's bounds whose solution is the only one and needs no guessing", () => {
    const problems = puzzles.flatMap((puzzle) =>
      findPoolPuzzleProblems(puzzle).map((problem) => `${repeatKeyOf(puzzle)}: ${problem}`),
    );

    expect(problems).toEqual([]);
  }, 60_000);

  it("never repeats a puzzle", () => {
    expect(new Set(puzzles.map(repeatKeyOf)).size).toBe(puzzles.length);
  });

  it.each(SIZES)("has six years of %s puzzles", (size) => {
    const count = puzzles.filter((puzzle) => puzzle.size === size).length;

    expect(count).toBe(POOL_SIZES[size]);
    expect(count).toBeGreaterThanOrEqual(6 * DAYS_A_YEAR[size]);
  });
});
