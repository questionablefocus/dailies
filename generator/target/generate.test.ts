import { describe, expect, it } from "vitest";

import { generateTargetPuzzle } from "./generate";
import { readTargetPool } from "./pool";

const pool = readTargetPool(
  ["100 8 7 5 3 2 803 3 0*1 6+4", "50 9 7 4 4 1 260 5 0+2 6+1 7*4 8-3", "100 75 50 25 7 3 554 4 1-5 6*4 7+2", ""].join(
    "\n",
  ),
);

describe("Picking a Target puzzle from the pool", () => {
  it("always picks the same puzzle for the same seed", () => {
    expect(generateTargetPuzzle("seed", pool, new Set())).toEqual(generateTargetPuzzle("seed", pool, new Set()));
  });

  it("never picks a puzzle used before", () => {
    const usedAllButOne = new Set(pool.repeatKeys.slice(1));

    expect(generateTargetPuzzle("seed", pool, usedAllButOne)).toEqual(pool.puzzleFor(pool.repeatKeys[0]!));
  });

  it("fails once every puzzle in the pool has been used", () => {
    expect(() => generateTargetPuzzle("seed", pool, new Set(pool.repeatKeys))).toThrow(
      "Every Target puzzle in the pool has been used",
    );
  });
});
