import { describe, expect, it } from "vitest";

import { parsePuzzle, repeatKeyOf } from "../../games/number-cross/puzzle";
import { largePuzzle, puzzleFrom, repeatedNumberPuzzle, smallPuzzle } from "../../games/number-cross/test-puzzles";
import { buildNumberCrossPool, findPoolPuzzleProblems } from "./build-pool";
import { createNumberCrossMaker } from "./maker";
import { formatNumberCrossPool, readNumberCrossPool } from "./pool";
import { NEEDS_A_GUESS, TWO_SOLUTIONS } from "./test-fixtures";
import { SHAPE_PROBLEM, validateNumberCrossPuzzleFromPool } from "./validate";

const MONDAY = "2026-12-28";
const WEDNESDAY = "2026-12-30";
const SATURDAY = "2027-01-02";

const poolFile = formatNumberCrossPool([smallPuzzle, largePuzzle]);
const pool = readNumberCrossPool(poolFile);
const onMonday = { pool, usedRepeatKeys: new Set<string>(), date: MONDAY };

describe("Validating a Number Cross puzzle before publishing", () => {
  it("finds nothing wrong with the pool's puzzle on a day of its size", () => {
    expect(validateNumberCrossPuzzleFromPool(smallPuzzle, onMonday)).toEqual([]);
    expect(validateNumberCrossPuzzleFromPool(largePuzzle, { ...onMonday, date: SATURDAY })).toEqual([]);
  });

  it("refuses a puzzle on a day of another size", () => {
    expect(validateNumberCrossPuzzleFromPool(smallPuzzle, { ...onMonday, date: WEDNESDAY })).toEqual([
      "2026-12-30 is for medium puzzles, not small",
    ]);
  });

  it("refuses a definition that isn't a Number Cross puzzle", () => {
    expect(validateNumberCrossPuzzleFromPool({ size: "small" }, onMonday)).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses a puzzle used before, or one that isn't in the pool", () => {
    const used = { ...onMonday, usedRepeatKeys: new Set([repeatKeyOf(smallPuzzle)]) };
    const otherBlanks = { ...smallPuzzle, blanks: smallPuzzle.blanks.slice(1) };

    expect(validateNumberCrossPuzzleFromPool(smallPuzzle, used)).toEqual(["puzzle used before"]);
    expect(validateNumberCrossPuzzleFromPool(otherBlanks, onMonday)).toEqual(["puzzle isn't in the puzzle pool"]);
  });
});

describe("Number Cross's maker", () => {
  const maker = createNumberCrossMaker({ read: async () => poolFile });

  it("picks an unused puzzle of the day's size, which then validates", async () => {
    expect(await maker.generate("seed", new Set(), MONDAY)).toEqual(smallPuzzle);
    expect(await maker.generate("seed", new Set(), SATURDAY)).toEqual(largePuzzle);
    expect(await maker.validate(largePuzzle, new Set(), SATURDAY)).toEqual([]);
  });

  it("fails, naming the size, once every puzzle of the day's size has been used", async () => {
    await expect(maker.generate("seed", new Set(), WEDNESDAY)).rejects.toThrow(
      "Every medium Number Cross puzzle in the pool has been used",
    );
  });
});

describe("Reading the Number Cross pool file", () => {
  it("lists each size's puzzles, and reads a puzzle from its line", () => {
    expect(pool.repeatKeys).toEqual([repeatKeyOf(smallPuzzle), repeatKeyOf(largePuzzle)]);
    expect(pool.repeatKeysOf("large")).toEqual([repeatKeyOf(largePuzzle)]);
    expect(pool.puzzleFor(repeatKeyOf(largePuzzle))).toEqual(largePuzzle);
    expect(pool.puzzleFor("not in the pool")).toBeUndefined();
  });

  it("refuses a malformed line once its puzzle is asked for", () => {
    const badLine = readNumberCrossPool("small ?12*?2=25 ..+.* ..46.?3 ..=.= ..48.72\n");

    expect(() => badLine.puzzleFor(badLine.repeatKeys[0]!)).toThrow("Not a Number Cross repeat key");
  });
});

describe("What the Number Cross pool takes", () => {
  it("builds puzzles of each size that fit the pool's rules", () => {
    const built = buildNumberCrossPool({ small: 2, medium: 1, large: 1 }, "test");

    expect(built.map((puzzle) => puzzle.size).toSorted()).toEqual(["large", "medium", "small", "small"]);
    expect(built.flatMap(findPoolPuzzleProblems)).toEqual([]);
  });

  it("takes the plan's examples", () => {
    expect(findPoolPuzzleProblems(smallPuzzle)).toEqual([]);
    expect(findPoolPuzzleProblems(largePuzzle)).toEqual([]);
  });

  it("refuses a puzzle outside its size's bounds, or with an equation that has no blank", () => {
    expect(findPoolPuzzleProblems(repeatedNumberPuzzle)).toEqual(["has 2 blanks, too many or too few"]);
    expect(findPoolPuzzleProblems({ ...largePuzzle, size: "large", blanks: largePuzzle.blanks.slice(0, 8) })).toEqual([
      "has 8 blanks, too many or too few",
    ]);
    const smallWithBlanksOnOneSide = parsePuzzle({
      ...smallPuzzle,
      blanks: [
        [2, 4],
        [4, 4],
        [0, 4],
      ],
    });
    expect(findPoolPuzzleProblems(smallWithBlanksOnOneSide)).toEqual(["has an equation with no blank"]);
  });

  it("refuses a dull equation", () => {
    const timesOne = puzzleFrom("small", ["?12 * 1 = ?12", ". . + . *", ". . 46 . ?3", ". . = . =", ". . 47 . 36"]);

    expect(findPoolPuzzleProblems({ ...timesOne, blanks: [...timesOne.blanks, [2, 2]] })).toEqual([
      "has a dull equation (× 1, ÷ 1 or a ÷ a)",
    ]);
  });

  it("refuses a puzzle with more than one solution, or one that needs a guess", () => {
    expect(findPoolPuzzleProblems(TWO_SOLUTIONS)).toEqual(["has more than one solution"]);
    expect(findPoolPuzzleProblems(NEEDS_A_GUESS)).toEqual(["can't be solved without guessing"]);
    expect(findPoolPuzzleProblems({ size: "small" })).toEqual([SHAPE_PROBLEM]);
  });
});
