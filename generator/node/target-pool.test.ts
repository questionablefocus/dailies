import { readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { findPoolPuzzleProblems, formatTargetPool, MAX_PUZZLES_PER_DEAL, readTargetPool } from "../target/pool";
import { loadTargetPool, TARGET_POOL_FILE } from "./load-target-pool";

let puzzles: TargetPuzzle[];
let problems: string[];

beforeAll(() => {
  const pool = loadTargetPool();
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
    const poolLines = readFileSync(TARGET_POOL_FILE, "utf8").trimEnd().split("\n");
    const timesDealt = new Map<string, number>();
    for (const { numbers } of puzzles) timesDealt.set(numbers.join(" "), (timesDealt.get(numbers.join(" ")) ?? 0) + 1);

    expect(puzzles).toHaveLength(poolLines.length);
    expect(Math.max(...timesDealt.values())).toBeLessThanOrEqual(MAX_PUZZLES_PER_DEAL);
  });

  it("has years of daily puzzles", () => {
    expect(puzzles.length).toBeGreaterThan(5 * 365);
  });

  it("is written in the pool file's own format", () => {
    expect(formatTargetPool(puzzles) === readFileSync(TARGET_POOL_FILE, "utf8")).toBe(true);
  });
});

describe("reading the pool file", () => {
  const twoPuzzles = "100 8 7 5 3 2 803 3 0*1 6+4\n50 9 7 4 4 1 260 5 0+2 6+1 7*4 8-3\n";

  it("reads each puzzle by its repeat key", () => {
    const pool = readTargetPool(twoPuzzles);

    expect(pool.repeatKeys).toEqual(["2 3 5 7 8 100 → 803", "1 4 4 7 9 50 → 260"]);
    expect(pool.puzzleFor("2 3 5 7 8 100 → 803")).toEqual({
      numbers: [100, 8, 7, 5, 3, 2],
      target: 803,
      par: 3,
      solution: [
        { left: 0, operator: "*", right: 1 },
        { left: 6, operator: "+", right: 4 },
      ],
    });
    expect(pool.puzzleFor("1 2 3 4 5 6 → 999")).toBeUndefined();
  });

  it("refuses a line that isn't numbers, target, par and steps", () => {
    expect(() => readTargetPool("100 8 7 5 3 two 803 3 0*1 6+4\n")).toThrow("malformed line");
    expect(() => readTargetPool("100 8 7 5 3 2 803 3\n")).toThrow("no solution");
  });

  it("refuses a malformed step once the puzzle is asked for", () => {
    const pool = readTargetPool("100 8 7 5 3 2 803 3 0x1 6+4\n");

    expect(() => pool.puzzleFor(pool.repeatKeys[0]!)).toThrow('malformed step "0x1"');
  });

  it("refuses the same numbers and target twice", () => {
    expect(() => readTargetPool("100 8 7 5 3 2 803 3 0*1 6+4\n2 3 5 7 8 100 803 3 5*4 6+3\n")).toThrow("twice");
  });
});
