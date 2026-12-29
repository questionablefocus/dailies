import { describe, expect, it } from "vitest";

import { countsTowardStreak, isOnPar, outcomeOf, type TargetOutcome } from "./outcome";
import { isFinished } from "./progress";
import { shareText } from "./share";
import { puzzle803, step } from "./test-puzzles";

const unsolved: TargetOutcome = { solved: false, revealed: false, tries: 0, numbersUsed: null, par: 3, closest: null };

describe("A Target play's outcome", () => {
  it("starts with nothing tried and the puzzle's par", () => {
    expect(outcomeOf(puzzle803, { tries: [], revealed: false })).toEqual(unsolved);
  });

  it("records the numbers used and the target as the closest once solved", () => {
    const progress = { tries: [[step(0, "+", 1)], puzzle803.solution], revealed: false };

    expect(outcomeOf(puzzle803, progress)).toEqual({
      solved: true,
      revealed: false,
      tries: 2,
      numbersUsed: 3,
      par: 3,
      closest: 803,
    });
  });

  it("is finished and counts toward the streak once solved or revealed", () => {
    const solved = { ...unsolved, solved: true, tries: 1, numbersUsed: 4, closest: 803 };
    const revealed = { ...unsolved, revealed: true };
    const banked = { ...unsolved, tries: 1, closest: 800 };

    expect([solved, revealed, banked].map(isFinished)).toEqual([true, true, false]);
    expect([solved, revealed, banked].map(countsTowardStreak)).toEqual([true, true, false]);
  });

  it("is on par when solved with par numbers", () => {
    const solvedWith = (numbersUsed: number) => ({ ...unsolved, solved: true, tries: 1, numbersUsed, closest: 803 });

    expect(isOnPar(solvedWith(3))).toBe(true);
    expect(isOnPar(solvedWith(4))).toBe(false);
    expect(isOnPar({ ...unsolved, revealed: true })).toBe(false);
  });
});

describe("Sharing a Target result", () => {
  it("shows the tries and numbers used against par once solved", () => {
    const solved = { ...unsolved, solved: true, tries: 2, numbersUsed: 4, closest: 803 };

    expect(shareText(12, puzzle803, solved)).toBe("Target #12 🎯 solved in 2 tries · 4 numbers (par 3)");
  });

  it("uses the singular for one try", () => {
    const solved = { ...unsolved, solved: true, tries: 1, numbersUsed: 3, closest: 803 };

    expect(shareText(12, puzzle803, solved)).toBe("Target #12 🎯 solved in 1 try · 3 numbers (par 3)");
  });

  it("says how far away the closest try is while unfinished", () => {
    expect(shareText(12, puzzle803, { ...unsolved, tries: 2, closest: 800 })).toBe("Target #12 · closest 3 away");
  });

  it("says revealed once a solution is revealed, even after banking", () => {
    expect(shareText(12, puzzle803, { ...unsolved, revealed: true, tries: 1, closest: 800 })).toBe(
      "Target #12 · revealed",
    );
  });

  it("has nothing to share before the first try", () => {
    expect(shareText(12, puzzle803, unsolved)).toBeUndefined();
  });
});
