import { describe, expect, it } from "vitest";

import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type SumStrikeOutcome } from "./outcome";
import { startProgress } from "./progress";
import { shareText } from "./share";
import { restart, strike, strikePuzzle, STRUCK_CELLS, threeMistakes } from "./test-puzzles";

const solvedOutcome: SumStrikeOutcome = { solved: true, mistakes: 1, restarts: 0 };

describe("A Strikeout play's outcome", () => {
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

  it("reads back a stored outcome, refusing one of the wrong shape", () => {
    expect(parseOutcome(JSON.parse(JSON.stringify(solvedOutcome)))).toEqual(solvedOutcome);
    expect(parseOutcome({ ...solvedOutcome, mistakes: 4 })).toBeUndefined();
    expect(parseOutcome({ ...solvedOutcome, restarts: -1 })).toBeUndefined();
    expect(parseOutcome({ mistakes: 0, restarts: 0 })).toBeUndefined();
  });
});

describe("Sharing a Strikeout result", () => {
  it("shows the lives left in the solving attempt", () => {
    expect(shareText(12, solvedOutcome)).toBe("Strikeout #12 ✅ solved · ❤️❤️🤍");
  });

  it("adds the restarts, if any", () => {
    expect(shareText(12, { solved: true, mistakes: 0, restarts: 1 })).toBe(
      "Strikeout #12 ✅ solved · ❤️❤️❤️ · 1 restart",
    );
    expect(shareText(12, { solved: true, mistakes: 2, restarts: 3 })).toBe(
      "Strikeout #12 ✅ solved · ❤️🤍🤍 · 3 restarts",
    );
  });

  it("has nothing to share before the puzzle is solved", () => {
    expect(shareText(12, { solved: false, mistakes: 3, restarts: 2 })).toBeUndefined();
  });
});
