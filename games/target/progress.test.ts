import { describe, expect, it } from "vitest";

import { extendsProgress, hasStarted, progressSolvedBy, readProgress, startProgress } from "./progress";
import { puzzle803, step } from "./test-puzzles";

/** 100 + 8 = 108: misses the target. */
const try108 = [step(0, "+", 1)];
/** 100 × 8 = 800, 800 + 7 = 807: misses the target. */
const try807 = [step(0, "*", 1), step(6, "+", 2)];
/** 100 × 8 = 800, 800 + 5 = 805, 805 − 2 = 803: solves with 4 numbers. */
const solveWithFour = [step(0, "*", 1), step(6, "+", 3), step(7, "-", 5)];

const solved = { steps: puzzle803.solution };

describe("Solving a Target puzzle", () => {
  it("records the try that makes the target as the play's progress", () => {
    expect(progressSolvedBy(puzzle803, puzzle803.solution)).toEqual(solved);
  });

  it("records nothing for a try that misses the target, or that the rules refuse", () => {
    expect(progressSolvedBy(puzzle803, try807)).toBeUndefined();
    expect(progressSolvedBy(puzzle803, [step(2, "/", 4)])).toBeUndefined();
  });

  it("has started only once solved, since nothing else is saved", () => {
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(solved)).toBe(true);
  });
});

describe("Reading Target progress", () => {
  it("reads a solve and progress with no steps", () => {
    expect(readProgress(puzzle803, JSON.parse(JSON.stringify(solved)))).toEqual(solved);
    expect(readProgress(puzzle803, { steps: [] })).toEqual(startProgress());
  });

  it("keeps only the step fields a client sent", () => {
    const snapshot = { steps: [{ ...step(0, "*", 1), note: "hi" }, step(6, "+", 4)] };

    expect(readProgress(puzzle803, snapshot)).toEqual(solved);
  });

  it.each([
    ["not an object", "steps"],
    ["a try that misses the target", { steps: try807 }],
    ["a step that isn't a step", { steps: [{ left: 0, operator: "%", right: 1 }] }],
    ["a step the rules refuse", { steps: [step(0, "*", 1), step(6, "+", 6)] }],
    ["a step after the target was made", { steps: [...puzzle803.solution, step(2, "+", 3)] }],
    ["more steps than six numbers allow", { steps: Array.from({ length: 6 }, () => step(0, "+", 1)) }],
  ])("refuses %s", (_, snapshot) => {
    expect(readProgress(puzzle803, snapshot)).toBeUndefined();
  });
});

/** Progress as stored before banking was removed: every recorded try, and a reveal flag that was always false. */
describe("Reading Target progress saved with banked tries", () => {
  it("reads a play whose last try made the target as solved by that try", () => {
    const stored = { tries: [try108, try807, puzzle803.solution], revealed: false };

    expect(readProgress(puzzle803, stored)).toEqual(solved);
  });

  it("reads a play of banked tries alone as not yet solved", () => {
    expect(readProgress(puzzle803, { tries: [try108, try807], revealed: false })).toEqual(startProgress());
    expect(readProgress(puzzle803, { tries: [], revealed: false })).toEqual(startProgress());
  });

  it.each([
    ["a last try the rules refuse", { tries: [try108, [step(2, "/", 4)]], revealed: false }],
    ["a last try that isn't a try", { tries: [try108, []], revealed: false }],
    ["a reveal", { tries: [puzzle803.solution], revealed: true }],
  ])("refuses %s", (_, stored) => {
    expect(readProgress(puzzle803, stored)).toBeUndefined();
  });
});

describe("Moving saved Target progress forward", () => {
  it("allows solving a play that isn't solved yet", () => {
    expect(extendsProgress(startProgress(), solved)).toBe(true);
  });

  it("never changes a solve", () => {
    expect(extendsProgress(solved, solved)).toBe(true);
    expect(extendsProgress(solved, { steps: solveWithFour })).toBe(false);
    expect(extendsProgress(solved, startProgress())).toBe(false);
  });
});
