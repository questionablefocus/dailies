import { describe, expect, it, vi } from "vitest";

import type { SudokuPuzzle } from "../../games/sudoku/puzzle";
import { sudokuPuzzle } from "../../games/sudoku/test-puzzles";
import { buildSudokuPool, findPoolPuzzleProblems } from "./build-pool";
import { countSolutions } from "./count-solutions";
import { createSudokuMaker } from "./maker";
import { formatSudokuPool, readSudokuPool, sudokuPoolPath } from "./pool";
import { PUZZLE_NEEDING } from "./test-fixtures";
import { SHAPE_PROBLEM, validateSudokuPuzzleFromPool } from "./validate";

const WEDNESDAY = "2026-12-30";
const MONDAY = "2026-12-28";
const SATURDAY = "2027-01-02";

/** A test puzzle as a pool entry of a difficulty (the validator trusts the pool's grades, which CI re-checks). */
function entry(givens: string, difficulty: SudokuPuzzle["difficulty"]): SudokuPuzzle {
  return { givens, solution: countSolutions(givens).first!, difficulty };
}

const medium = entry(PUZZLE_NEEDING["naked pair"]!, "medium");
const expert = entry(PUZZLE_NEEDING.swordfish!, "expert");
const mediumPool = readSudokuPool(formatSudokuPool([medium]), "medium");
const hardPool = readSudokuPool(formatSudokuPool([sudokuPuzzle]), "hard");
const expertPool = readSudokuPool(formatSudokuPool([expert]), "expert");
const onWednesday = { pool: hardPool, usedRepeatKeys: new Set<string>(), date: WEDNESDAY };

describe("Validating a Sudoku puzzle before publishing", () => {
  it("finds nothing wrong with the pool's puzzle on a day of its difficulty", () => {
    expect(validateSudokuPuzzleFromPool(sudokuPuzzle, onWednesday)).toEqual([]);
    expect(validateSudokuPuzzleFromPool(medium, { pool: mediumPool, usedRepeatKeys: new Set(), date: MONDAY })).toEqual(
      [],
    );
  });

  it("refuses a puzzle on a day of another difficulty", () => {
    const problems = validateSudokuPuzzleFromPool(sudokuPuzzle, {
      pool: expertPool,
      usedRepeatKeys: new Set(),
      date: SATURDAY,
    });
    expect(problems).toContainEqual(expect.stringMatching(/expert.*not hard/));
  });

  it("refuses a definition that isn't a Sudoku puzzle", () => {
    expect(validateSudokuPuzzleFromPool({ givens: "123" }, onWednesday)).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses givens used before", () => {
    const used = { ...onWednesday, usedRepeatKeys: new Set([sudokuPuzzle.givens]) };

    expect(validateSudokuPuzzleFromPool(sudokuPuzzle, used)).toContainEqual(expect.stringMatching(/used before/));
  });

  it("refuses givens that aren't in the day's difficulty pool", () => {
    const notInPool = entry(PUZZLE_NEEDING["X-wing"]!, "hard");
    const relabelled = { ...expert, difficulty: "hard" as const };

    expect(validateSudokuPuzzleFromPool(notInPool, onWednesday)).toContainEqual(expect.stringMatching(/puzzle pool/));
    expect(validateSudokuPuzzleFromPool(relabelled, onWednesday)).toContainEqual(expect.stringMatching(/puzzle pool/));
  });

  it("refuses a grid where every cell is a given", () => {
    const nothingToPlay = { ...sudokuPuzzle, givens: sudokuPuzzle.solution };
    const problems = validateSudokuPuzzleFromPool(nothingToPlay, onWednesday);

    expect(problems).toContainEqual(expect.stringMatching(/every cell is a given/));
    expect(problems).toContainEqual(expect.stringMatching(/puzzle pool/));
  });
});

describe("Sudoku's maker", () => {
  const reads: string[] = [];
  const filesByPath: Record<string, string> = {
    [sudokuPoolPath("medium")]: formatSudokuPool([medium]),
    [sudokuPoolPath("hard")]: formatSudokuPool([sudokuPuzzle]),
    [sudokuPoolPath("expert")]: formatSudokuPool([expert]),
  };
  const maker = createSudokuMaker({
    read: async (path) => {
      reads.push(path);
      const contents = filesByPath[path];
      if (contents === undefined) throw new Error(`unexpected read: ${path}`);
      return contents;
    },
  });

  it("loads only the day's difficulty shard, picks an unused puzzle, and validates it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await maker.generate("seed", new Set(), MONDAY)).toEqual(medium);
    expect(reads).toEqual([sudokuPoolPath("medium")]);

    expect(await maker.generate("seed", new Set(), WEDNESDAY)).toEqual(sudokuPuzzle);
    expect(await maker.generate("seed", new Set(), SATURDAY)).toEqual(expert);
    expect(await maker.validate(expert, new Set(), SATURDAY)).toEqual([]);
    expect(reads).toEqual([sudokuPoolPath("medium"), sudokuPoolPath("hard"), sudokuPoolPath("expert")]);
    warn.mockRestore();
  });

  it("fails, naming the difficulty, once every puzzle of the day's difficulty has been used", async () => {
    await expect(maker.generate("seed", new Set([medium.givens]), MONDAY)).rejects.toThrow(
      "Every medium Sudoku puzzle in the pool has been used",
    );
  });
});

describe("Reading a Sudoku difficulty shard", () => {
  it("lists the shard's repeat keys and reads a puzzle from its line", () => {
    expect(expertPool.repeatKeys).toEqual([expert.givens]);
    expect(expertPool.puzzleFor(expert.givens)).toEqual(expert);
    expect(expertPool.puzzleFor("not in the pool")).toBeUndefined();
  });

  it("refuses a malformed line once its puzzle is asked for", () => {
    const badSolution = readSudokuPool(`${sudokuPuzzle.givens} ${"1".repeat(81)}\n`, "hard");

    expect(() => badSolution.puzzleFor(sudokuPuzzle.givens)).toThrow("Not a Sudoku pool line");
  });
});

describe("What the Sudoku pool takes", () => {
  it("stops with a clear error when maxAttempts is exceeded", () => {
    expect(() => buildSudokuPool({ medium: 1, hard: 0, expert: 0 }, "test", 0)).toThrow(/after 0 attempts/);
  });

  it("refuses a puzzle with nothing to play, more than one solution, or a wrong shape", () => {
    const solved = sudokuPuzzle.solution;

    expect(findPoolPuzzleProblems({ ...sudokuPuzzle, givens: solved })).toContainEqual(
      expect.stringMatching(/every cell is a given/),
    );
    expect(findPoolPuzzleProblems({ ...sudokuPuzzle, givens: "0".repeat(18) + solved.slice(18) })).toContainEqual(
      expect.stringMatching(/more than one solution/),
    );
    expect(findPoolPuzzleProblems({ givens: "x" })).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses a puzzle graded other than its difficulty", () => {
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING["hidden single"]!, "medium"))).toContainEqual(
      expect.stringMatching(/graded easy, not medium/),
    );
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING.swordfish!, "hard"))).toContainEqual(
      expect.stringMatching(/graded expert, not hard/),
    );
  });

  it("refuses a puzzle that needs its difficulty's techniques too few times", () => {
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING["X-wing"]!, "hard"))).toContainEqual(
      expect.stringMatching(/needs hard techniques.*at least 2/),
    );
  });
});
