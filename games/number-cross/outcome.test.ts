import { describe, expect, it } from "vitest";

import {
  countsTowardStreak,
  isFinished,
  isMistakeFree,
  type NumberCrossOutcome,
  outcomeOf,
  parseOutcome,
} from "./outcome";
import { startProgress } from "./progress";
import { place, restart, smallPuzzle, solve, threeCell, threeMistakes } from "./test-puzzles";

const solvedOutcome: NumberCrossOutcome = { solved: true, mistakes: 1, restarts: 0, size: "small" };

describe("A Number Cross play's outcome", () => {
  it("records the solve, this attempt's mistakes, the restarts and the puzzle's size", () => {
    const moves = [...threeMistakes, restart, place(threeCell, 2), ...solve(smallPuzzle)];

    expect(outcomeOf(smallPuzzle, { moves })).toEqual({ solved: true, mistakes: 1, restarts: 1, size: "small" });
    expect(outcomeOf(smallPuzzle, startProgress())).toEqual({
      solved: false,
      mistakes: 0,
      restarts: 0,
      size: "small",
    });
  });

  it("is finished, and counts toward the streak, only once solved: running out of lives isn't the end", () => {
    const outOfLives: NumberCrossOutcome = { solved: false, mistakes: 3, restarts: 0, size: "large" };

    expect([isFinished(solvedOutcome), countsTowardStreak(solvedOutcome)]).toEqual([true, true]);
    expect([isFinished(outOfLives), countsTowardStreak(outOfLives)]).toEqual([false, false]);
  });

  it("reads back a stored outcome, refusing one of the wrong shape", () => {
    expect(parseOutcome(JSON.parse(JSON.stringify(solvedOutcome)))).toEqual(solvedOutcome);
    expect(parseOutcome({ ...solvedOutcome, extra: 1 })).toEqual(solvedOutcome);
    expect(parseOutcome({ ...solvedOutcome, mistakes: 4 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, restarts: -1 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, size: "huge" })).toBeUndefined();
    expect(parseOutcome({ mistakes: 0, restarts: 0, size: "small" })).toBeUndefined();
  });

  it("is mistake-free only with no mistake in this attempt and no restart before it", () => {
    expect(isMistakeFree({ ...solvedOutcome, mistakes: 0 })).toBe(true);
    expect(isMistakeFree(solvedOutcome)).toBe(false);
    expect(isMistakeFree({ ...solvedOutcome, mistakes: 0, restarts: 1 })).toBe(false);
  });
});
