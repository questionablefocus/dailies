import { beforeAll, describe, expect, it } from "vitest";

import { repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool, findPoolPuzzleProblems } from "../sum-strike/build-pool";
import { formatSumStrikePool, readSumStrikePool, SUM_STRIKE_POOL_PATH } from "../sum-strike/pool";
import { diskDataFiles } from "./load-word-lists";

let poolFile: string;
let puzzles: SumStrikePuzzle[];

beforeAll(async () => {
  poolFile = await diskDataFiles.read(SUM_STRIKE_POOL_PATH);
  const pool = readSumStrikePool(poolFile);
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
});

describe("the Sum Strike puzzle pool", () => {
  it("is exactly what the builder makes from its seed, else run `pnpm puzzles:build-sum-strike-pool`", () => {
    // Compared as a boolean: a diff of the whole 215 kB pool would drown the test output.
    expect(formatSumStrikePool(buildSumStrikePool()) === poolFile).toBe(true);
  }, 30_000);

  it("holds only puzzles in the difficulty band whose solution, re-solved, is the only one and needs no guessing", () => {
    const problems = puzzles.flatMap((puzzle) =>
      findPoolPuzzleProblems(puzzle).map((problem) => `${repeatKeyOf(puzzle)}: ${problem}`),
    );

    expect(problems).toEqual([]);
  }, 30_000);

  it("never repeats a puzzle, and has years of daily puzzles", () => {
    expect(new Set(puzzles.map(repeatKeyOf)).size).toBe(puzzles.length);
    expect(puzzles.length).toBeGreaterThan(5 * 365);
  });
});

describe("reading the pool file", () => {
  it("reads each puzzle from its line, which is its repeat key", async () => {
    const pool = readSumStrikePool(formatSumStrikePool(puzzles.slice(0, 2)));

    expect(pool.repeatKeys).toEqual(puzzles.slice(0, 2).map(repeatKeyOf));
    expect(pool.puzzleFor(pool.repeatKeys[1]!)).toEqual(puzzles[1]);
    expect(pool.puzzleFor("not in the pool")).toBeUndefined();
  });

  it("refuses a malformed line once its puzzle is asked for", () => {
    const pool = readSumStrikePool(`${"1".repeat(48)}0 ${"1".repeat(49)}\n`);

    expect(() => pool.puzzleFor(pool.repeatKeys[0]!)).toThrow("Not a Sum Strike repeat key");
  });
});
