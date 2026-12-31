import { beforeAll, describe, expect, it } from "vitest";

import { repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool } from "../sum-strike/build-pool";
import { formatSumStrikePool, readSumStrikePool, SUM_STRIKE_POOL_PATH } from "../sum-strike/pool";
import { diskDataFiles } from "./disk-data-files";

let poolFile: string;
let puzzles: SumStrikePuzzle[];

beforeAll(async () => {
  poolFile = await diskDataFiles.read(SUM_STRIKE_POOL_PATH);
  const pool = readSumStrikePool(poolFile);
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
});

describe("the Sum Strike puzzle pool", () => {
  // `buildSumStrikePool` runs `findPoolPuzzleProblems` (deduction + exhaustive solver) on every accepted puzzle, so
  // verifying byte-for-byte equality with `poolFile` proves both determinism and full solver validity in one pass.
  it("matches the solver-verified builder output, else run `pnpm puzzles:build-sum-strike-pool`", () => {
    const built = buildSumStrikePool();
    // Compared as a boolean: a diff of the whole 215 kB pool would drown the test output.
    expect(formatSumStrikePool(built) === poolFile).toBe(true);
  }, 30_000);

  it("never repeats a puzzle, and has years of daily puzzles", () => {
    expect(new Set(puzzles.map(repeatKeyOf)).size).toBe(puzzles.length);
    expect(puzzles.length).toBeGreaterThan(5 * 365);
  });
});

describe("reading the pool file", () => {
  it("reads each puzzle from its line, which is its repeat key", () => {
    const pool = readSumStrikePool(formatSumStrikePool(puzzles.slice(0, 2)));

    expect(pool.repeatKeys).toEqual(puzzles.slice(0, 2).map(repeatKeyOf));
    expect(pool.has(pool.repeatKeys[1]!)).toBe(true);
    expect(pool.has("not in the pool")).toBe(false);
    expect(pool.puzzleFor(pool.repeatKeys[1]!)).toEqual(puzzles[1]);
    expect(pool.puzzleFor("not in the pool")).toBeUndefined();
  });

  it("refuses a malformed line once its puzzle is asked for", () => {
    const pool = readSumStrikePool(`${"1".repeat(48)}0 ${"1".repeat(49)}\n`);

    expect(() => pool.puzzleFor(pool.repeatKeys[0]!)).toThrow("Not a Sum Strike repeat key");
  });
});
