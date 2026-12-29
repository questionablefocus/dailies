import { readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { formatTargetPool, MAX_PAR, MIN_PAR, readTargetPool } from "../target/pool";
import { solveTarget } from "../target/solver";
import { findPoolPuzzleProblems } from "../target/validate";
import { loadTargetPool, TARGET_POOL_FILE } from "./load-target-pool";

let puzzles: TargetPuzzle[];

beforeAll(() => {
  const pool = loadTargetPool();
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
});

describe("the Target puzzle pool", () => {
  it("matches the solver: re-solving each puzzle gives its par and solution, else run `pnpm puzzles:build-target-pool`", () => {
    const drifted = puzzles.filter((puzzle) => {
      const solved = solveTarget(puzzle.numbers, puzzle.target);
      return solved?.par !== puzzle.par || JSON.stringify(solved.solution) !== JSON.stringify(puzzle.solution);
    });

    expect(drifted.map(repeatKeyOf)).toEqual([]);
  });

  it("holds only dealable puzzles whose solution makes the target with par numbers, par 3 to 5", () => {
    const problems = puzzles.flatMap((puzzle) =>
      findPoolPuzzleProblems(puzzle).map((problem) => `${repeatKeyOf(puzzle)}: ${problem}`),
    );

    expect(problems).toEqual([]);
    expect(puzzles.every(({ par }) => par >= MIN_PAR && par <= MAX_PAR)).toBe(true);
  });

  it("never repeats a deal and target", () => {
    expect(new Set(puzzles.map(repeatKeyOf)).size).toBe(puzzles.length);
  });

  it("has years of daily puzzles", () => {
    expect(puzzles.length).toBeGreaterThan(5 * 365);
  });

  it("is written in the pool file's own format", () => {
    expect(formatTargetPool(puzzles) === readFileSync(TARGET_POOL_FILE, "utf8")).toBe(true);
  });
});

describe("reading the pool file", () => {
  it("reads back the puzzles it was written from", () => {
    const pool = readTargetPool(formatTargetPool(puzzles.slice(0, 3)));

    expect(pool.repeatKeys).toEqual(puzzles.slice(0, 3).map(repeatKeyOf));
    expect(pool.puzzleFor(pool.repeatKeys[1]!)).toEqual(puzzles[1]);
  });

  it("has no puzzle for a repeat key that isn't in it", () => {
    expect(readTargetPool(formatTargetPool(puzzles.slice(0, 3))).puzzleFor("1 2 3 4 5 6 → 999")).toBeUndefined();
  });

  it("refuses a malformed step", () => {
    const pool = readTargetPool("100 8 7 5 3 2 803 3 0x1 6+4\n");

    expect(() => pool.puzzleFor(pool.repeatKeys[0]!)).toThrow('malformed step "0x1"');
  });
});
