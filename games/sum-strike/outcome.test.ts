import { describe, expect, it } from "vitest";

import { livesLeft } from "./board";
import {
  countsTowardStreak,
  isFinished,
  isMistakeFree,
  outcomeOf,
  parseOutcome,
  type SumStrikeOutcome,
} from "./outcome";
import { startProgress } from "./progress";
import { restart, strike, strikePuzzle, STRUCK_CELLS, threeMistakes } from "./test-puzzles";

const solvedOutcome: SumStrikeOutcome = { solved: true, mistakes: 1, restarts: 0 };

describe("A Sum Strike play's outcome", () => {
  it("records the solve, this attempt's mistakes and the restarts", () => {
    const moves = [...threeMistakes, restart, threeMistakes[0]!, ...STRUCK_CELLS.map(strike)];

    expect(outcomeOf(strikePuzzle, { moves })).toEqual({ solved: true, mistakes: 1, restarts: 1 });
    expect(outcomeOf(strikePuzzle, startProgress())).toEqual({ solved: false, mistakes: 0, restarts: 0 });
  });

  it("is finished, and counts toward the streak, only once solved: running out of lives isn't the end", () => {
    const outOfLives: SumStrikeOutcome = { solved: false, mistakes: 3, restarts: 0 };

    expect([isFinished(solvedOutcome), countsTowardStreak(solvedOutcome)]).toEqual([true, true]);
    expect([isFinished(outOfLives), countsTowardStreak(outOfLives)]).toEqual([false, false]);
  });

  it("reads back a stored outcome, refusing one of the wrong shape or impossible state", () => {
    expect(parseOutcome(JSON.parse(JSON.stringify(solvedOutcome)))).toEqual(solvedOutcome);
    expect(parseOutcome({ solved: false, mistakes: 3, restarts: 0 })).toEqual({
      solved: false,
      mistakes: 3,
      restarts: 0,
    });
    expect(parseOutcome({ solved: true, mistakes: 3, restarts: 0 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, mistakes: 4 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, restarts: -1 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, restarts: Number.MAX_SAFE_INTEGER + 1 })).toBeUndefined();
    expect(parseOutcome({ mistakes: 0, restarts: 0 })).toBeUndefined();
    expect(parseOutcome([])).toBeUndefined();
  });
});

describe("How a Sum Strike play went", () => {
  it("is mistake-free only with no mistake in this attempt and no restart before it", () => {
    expect(isMistakeFree({ solved: true, mistakes: 0, restarts: 0 })).toBe(true);
    expect(isMistakeFree({ solved: true, mistakes: 1, restarts: 0 })).toBe(false);
    expect(isMistakeFree({ solved: true, mistakes: 0, restarts: 1 })).toBe(false);
  });

  it("counts the lives left", () => {
    expect(livesLeft(1)).toBe(2);
    expect(livesLeft(3)).toBe(0);
  });
});
