import { describe, expect, it } from "vitest";

import { countsTowardStreak, isFinished, isOnPar, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { puzzle803, step } from "./test-puzzles";

const notStarted: TargetOutcome = {
  solved: false,
  revealed: false,
  tries: 0,
  numbersUsed: null,
  par: 3,
  closestAway: null,
};
const solvedWith = (numbersUsed: number): TargetOutcome => ({
  ...notStarted,
  solved: true,
  tries: 1,
  numbersUsed,
  closestAway: 0,
});
const banked: TargetOutcome = { ...notStarted, tries: 1, closestAway: 3 };
const revealed: TargetOutcome = { ...notStarted, revealed: true };

describe("A Target play's outcome", () => {
  it("starts with nothing tried and the puzzle's par", () => {
    expect(outcomeOf(puzzle803, { tries: [], revealed: false })).toEqual(notStarted);
  });

  it("records how far the closest banked try is", () => {
    const progress = { tries: [[step(0, "+", 1)], [step(0, "*", 1)]], revealed: false };

    expect(outcomeOf(puzzle803, progress)).toEqual({ ...notStarted, tries: 2, closestAway: 3 });
  });

  it("records the numbers used once solved, with nothing left between the closest try and the target", () => {
    const progress = { tries: [[step(0, "+", 1)], puzzle803.solution], revealed: false };

    expect(outcomeOf(puzzle803, progress)).toEqual({
      solved: true,
      revealed: false,
      tries: 2,
      numbersUsed: 3,
      par: 3,
      closestAway: 0,
    });
  });

  it("is finished and counts toward the streak once solved or revealed", () => {
    expect(isFinished(solvedWith(4))).toBe(true);
    expect(isFinished(revealed)).toBe(true);
    expect(isFinished(banked)).toBe(false);
    expect(countsTowardStreak(solvedWith(4))).toBe(true);
    expect(countsTowardStreak(revealed)).toBe(true);
    expect(countsTowardStreak(banked)).toBe(false);
  });

  it("is on par when solved with par numbers", () => {
    expect(isOnPar(solvedWith(3))).toBe(true);
    expect(isOnPar(solvedWith(4))).toBe(false);
    expect(isOnPar(revealed)).toBe(false);
  });
});

describe("Reading a stored Target outcome", () => {
  it("reads back every kind of outcome as it was stored", () => {
    for (const outcome of [notStarted, banked, revealed, solvedWith(4)]) {
      expect(parseOutcome(JSON.parse(JSON.stringify(outcome)))).toEqual(outcome);
    }
  });

  it.each([
    ["a solve with no numbers used", { ...solvedWith(3), numbersUsed: null }],
    ["a solve that was also revealed", { ...solvedWith(3), revealed: true }],
    ["a solve still some way off", { ...solvedWith(3), closestAway: 2 }],
    ["an unsolved play with numbers used", { ...banked, numbersUsed: 3 }],
    ["an unsolved play that hit the target", { ...banked, closestAway: 0 }],
    ["more tries than the cap", { ...banked, tries: 51 }],
    ["no par", { ...banked, par: undefined }],
    ["not an object", "solved"],
  ])("refuses %s", (_, stored) => {
    expect(parseOutcome(stored)).toBeUndefined();
  });
});
