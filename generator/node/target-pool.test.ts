import { readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { findPoolPuzzleProblems, MAX_PUZZLES_PER_DEAL } from "../target/build-pool";
import { formatTargetPool, readTargetPool, TARGET_POOL_PATH } from "../target/pool";
import { dataFilePath, diskDataFiles } from "./disk-data-files";

let puzzles: TargetPuzzle[];
let problems: string[];

beforeAll(async () => {
  const pool = readTargetPool(await diskDataFiles.read(TARGET_POOL_PATH));
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
  // Re-solving all 2,200 puzzles takes a few seconds, so it is done once.
  problems = puzzles.flatMap((puzzle) =>
    findPoolPuzzleProblems(puzzle).map((problem) => `${repeatKeyOf(puzzle)}: ${problem}`),
  );
}, 30_000);

describe("the Target puzzle pool", () => {
  it("holds only dealable puzzles whose par, re-solved, is the fewest numbers, and whose solution makes the target with par numbers", () => {
    expect(problems).toEqual([]);
  });

  it("never repeats a deal and target, and deals no six numbers more than three times", () => {
    const repeatKeys = new Set(puzzles.map(repeatKeyOf));
    const timesDealt = new Map<string, number>();
    for (const { numbers } of puzzles) timesDealt.set(numbers.join(" "), (timesDealt.get(numbers.join(" ")) ?? 0) + 1);

    expect(repeatKeys.size).toBe(puzzles.length);
    expect(Math.max(...timesDealt.values())).toBeLessThanOrEqual(MAX_PUZZLES_PER_DEAL);
  });

  it("has years of daily puzzles", () => {
    expect(puzzles.length).toBeGreaterThan(5 * 365);
  });

  it("is written in the pool file's own format", () => {
    // Compared as a boolean: a diff of the whole 74 kB pool would drown the test output.
    expect(formatTargetPool(puzzles) === readFileSync(dataFilePath(TARGET_POOL_PATH), "utf8")).toBe(true);
  });
});

function onlyPuzzleOf(poolFile: string) {
  const pool = readTargetPool(poolFile);
  return pool.puzzleFor(pool.repeatKeys[0]!);
}

describe("reading the pool file", () => {
  const twoPuzzles = "100 8 7 5 3 2 803 3 0*1 6+4\n50 9 7 4 4 1 260 5 0+2 6+1 7*4 8-3\n";

  it("reads each puzzle by its repeat key, the start of its line", () => {
    const pool = readTargetPool(twoPuzzles);

    expect(pool.repeatKeys).toEqual(["100 8 7 5 3 2 803", "50 9 7 4 4 1 260"]);
    expect(pool.puzzleFor("100 8 7 5 3 2 803")).toEqual({
      numbers: [100, 8, 7, 5, 3, 2],
      target: 803,
      par: 3,
      solution: [
        { left: 0, operator: "*", right: 1 },
        { left: 6, operator: "+", right: 4 },
      ],
    });
    expect(pool.puzzleFor("6 5 4 3 2 1 999")).toBeUndefined();
  });

  it("refuses, once the puzzle is asked for, a line that isn't numbers, target, par and steps", () => {
    expect(() => onlyPuzzleOf("100 8 7 5 3 two 803 3 0*1 6+4\n")).toThrow("malformed line");
    expect(() => onlyPuzzleOf("100 8 7 5 3 2 803\n")).toThrow("malformed line");
    expect(() => onlyPuzzleOf("100 8 7 5 3 2 803 3\n")).toThrow("no solution");
    expect(() => onlyPuzzleOf("100 8 7 5 3 2 803 3 0x1 6+4\n")).toThrow('malformed step "0x1"');
  });

  it("refuses a line whose numbers aren't largest first, since its key wouldn't match the puzzle's", () => {
    expect(() => onlyPuzzleOf("2 3 5 7 8 100 803 3 5*4 6+3\n")).toThrow("largest first");
  });
});
