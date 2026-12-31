import { describe, expect, it } from "vitest";

import { countsTowardStreak, isFinished, isOnPar, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { STARTED_PROGRESS, startProgress } from "./progress";
import { puzzle803, step } from "./test-puzzles";

const notSolved: TargetOutcome = { solved: false, numbersUsed: null, par: 3 };
const solvedWith = (numbersUsed: number): TargetOutcome => ({ solved: true, numbersUsed, par: 3 });

describe("A Target play's outcome", () => {
  it("is not solved before a solve, with the puzzle's par", () => {
    expect(outcomeOf(puzzle803, startProgress())).toEqual(notSolved);
    expect(outcomeOf(puzzle803, STARTED_PROGRESS)).toEqual(notSolved);
  });

  it("records the starting numbers in the result that made the target", () => {
    expect(outcomeOf(puzzle803, { started: true, steps: puzzle803.solution })).toEqual(solvedWith(3));
    const withFour = [step(0, "*", 1), step(6, "+", 3), step(7, "-", 5)];
    expect(outcomeOf(puzzle803, { started: true, steps: withFour })).toEqual(solvedWith(4));
  });

  it("refuses progress whose steps don't make the target, since only a solve has steps", () => {
    expect(() => outcomeOf(puzzle803, { started: true, steps: [step(0, "+", 1)] })).toThrow("don't make the target");
  });

  it("is finished and counts toward the streak only once solved", () => {
    expect(isFinished(solvedWith(4))).toBe(true);
    expect(isFinished(notSolved)).toBe(false);
    expect(countsTowardStreak(solvedWith(4))).toBe(true);
    expect(countsTowardStreak(notSolved)).toBe(false);
  });

  it("is on par when solved with par numbers", () => {
    expect(isOnPar(solvedWith(3))).toBe(true);
    expect(isOnPar(solvedWith(4))).toBe(false);
    expect(isOnPar(notSolved)).toBe(false);
  });
});

describe("Reading a stored Target outcome", () => {
  it("reads back every kind of outcome as it was stored", () => {
    for (const outcome of [notSolved, solvedWith(4)]) {
      expect(parseOutcome(JSON.parse(JSON.stringify(outcome)))).toEqual(outcome);
    }
  });

  it("reads outcomes stored before banking was removed, keeping whether they were solved and the numbers used", () => {
    const solvedInTwoTries = { solved: true, revealed: false, tries: 2, numbersUsed: 4, par: 3, closestAway: 0 };
    const banked = { solved: false, revealed: false, tries: 1, numbersUsed: null, par: 3, closestAway: 695 };

    expect(parseOutcome(solvedInTwoTries)).toEqual(solvedWith(4));
    expect(parseOutcome(banked)).toEqual(notSolved);
  });

  it.each([
    ["a solve with no numbers used", { ...solvedWith(3), numbersUsed: null }],
    ["a solve with only one number used", { ...solvedWith(3), numbersUsed: 1 }],
    ["a solve with more numbers than there are", { ...solvedWith(3), numbersUsed: 7 }],
    ["an unsolved play with numbers used", { ...notSolved, numbersUsed: 3 }],
    ["no par", { ...notSolved, par: undefined }],
    ["a par of 1", { ...notSolved, par: 1 }],
    ["not an object", "solved"],
    ["an array", []],
  ])("refuses %s", (_, stored) => {
    expect(parseOutcome(stored)).toBeUndefined();
  });
});
