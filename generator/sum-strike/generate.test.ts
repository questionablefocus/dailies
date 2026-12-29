import { describe, expect, it } from "vitest";

import { buildSumStrikePool } from "./build-pool";
import { generateSumStrikePuzzle } from "./generate";
import { formatSumStrikePool, readSumStrikePool } from "./pool";

describe("Picking a Strikeout puzzle from the pool", () => {
  const pool = readSumStrikePool(formatSumStrikePool(buildSumStrikePool(3)));

  it("always picks the same puzzle for the same seed", () => {
    expect(generateSumStrikePuzzle("seed", pool, new Set())).toEqual(generateSumStrikePuzzle("seed", pool, new Set()));
  });

  it("never picks a puzzle used before", () => {
    const usedAllButOne = new Set(pool.repeatKeys.slice(1));

    expect(generateSumStrikePuzzle("seed", pool, usedAllButOne)).toEqual(pool.puzzleFor(pool.repeatKeys[0]!));
  });

  it("fails once every puzzle in the pool has been used", () => {
    expect(() => generateSumStrikePuzzle("seed", pool, new Set(pool.repeatKeys))).toThrow(
      "Every Strikeout puzzle in the pool has been used",
    );
  });
});
