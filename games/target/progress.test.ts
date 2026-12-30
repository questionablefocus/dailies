import { describe, expect, it } from "vitest";

import {
  extendsProgress,
  hasStarted,
  progressSolvedBy,
  readProgress,
  startedProgress,
  startProgress,
} from "./progress";
import { puzzle803, step } from "./test-puzzles";

/** 100 + 8 = 108: misses the target. */
const try108 = [step(0, "+", 1)];
/** 100 × 8 = 800, 800 + 7 = 807: misses the target. */
const try807 = [step(0, "*", 1), step(6, "+", 2)];
/** 100 × 8 = 800, 800 + 5 = 805, 805 − 2 = 803: solves with 4 numbers. */
const solveWithFour = [step(0, "*", 1), step(6, "+", 3), step(7, "-", 5)];

const notStarted = { started: false, steps: [] };
const started = { started: true, steps: [] };
const solved = { started: true, steps: puzzle803.solution };

describe("Playing a Target puzzle", () => {
  it("starts unstarted, and is started once the player makes a step", () => {
    expect(startProgress()).toEqual(notStarted);
    expect(startedProgress()).toEqual(started);
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(startedProgress())).toBe(true);
  });

  it("records the try that makes the target as the play's solve", () => {
    expect(progressSolvedBy(puzzle803, puzzle803.solution)).toEqual(solved);
    expect(hasStarted(solved)).toBe(true);
  });

  it("records no solve for a try that misses the target, or that the rules refuse", () => {
    expect(progressSolvedBy(puzzle803, try807)).toBeUndefined();
    expect(progressSolvedBy(puzzle803, [step(2, "/", 4)])).toBeUndefined();
  });
});

describe("Reading Target progress", () => {
  it("reads unstarted, started and solved progress", () => {
    expect(readProgress(puzzle803, notStarted)).toEqual(notStarted);
    expect(readProgress(puzzle803, started)).toEqual(started);
    expect(readProgress(puzzle803, JSON.parse(JSON.stringify(solved)))).toEqual(solved);
  });

  it("keeps only the step fields a client sent", () => {
    const snapshot = { started: true, steps: [{ ...step(0, "*", 1), note: "hi" }, step(6, "+", 4)] };

    expect(readProgress(puzzle803, snapshot)).toEqual(solved);
  });

  it.each([
    ["not an object", "steps"],
    ["no started flag", { steps: [] }],
    ["a solve that isn't started", { started: false, steps: puzzle803.solution }],
    ["a try that misses the target", { started: true, steps: try807 }],
    ["a step that isn't a step", { started: true, steps: [{ left: 0, operator: "%", right: 1 }] }],
    ["a step the rules refuse", { started: true, steps: [step(0, "*", 1), step(6, "+", 6)] }],
    ["a step after the target was made", { started: true, steps: [...puzzle803.solution, step(2, "+", 3)] }],
    ["more steps than six numbers allow", { started: true, steps: Array.from({ length: 6 }, () => step(0, "+", 1)) }],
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

  it("reads any other play as started but not yet solved", () => {
    expect(readProgress(puzzle803, { tries: [try108, try807], revealed: false })).toEqual(started);
    expect(readProgress(puzzle803, { tries: [try108, [step(2, "/", 4)]], revealed: false })).toEqual(started);
  });

  it("refuses a reveal", () => {
    expect(readProgress(puzzle803, { tries: [puzzle803.solution], revealed: true })).toBeUndefined();
  });
});

describe("Moving saved Target progress forward", () => {
  it("allows starting a play and solving it", () => {
    expect(extendsProgress(notStarted, started)).toBe(true);
    expect(extendsProgress(started, solved)).toBe(true);
    expect(extendsProgress(notStarted, solved)).toBe(true);
  });

  it("never unstarts a play", () => {
    expect(extendsProgress(started, notStarted)).toBe(false);
  });

  it("never changes a solve", () => {
    expect(extendsProgress(solved, solved)).toBe(true);
    expect(extendsProgress(solved, { started: true, steps: solveWithFour })).toBe(false);
    expect(extendsProgress(solved, started)).toBe(false);
  });
});
