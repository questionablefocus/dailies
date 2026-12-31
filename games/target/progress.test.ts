import { describe, expect, it } from "vitest";

import { targetRules } from "./index";
import {
  extendsProgress,
  hasStarted,
  parseProgress,
  progressAfterStep,
  progressSolvedBy,
  readProgress,
  STARTED_PROGRESS,
  startProgress,
  type TargetProgress,
} from "./progress";
import { puzzle803, step } from "./test-puzzles";

/** 100 + 8 = 108: misses the target. */
const try108 = [step(0, "+", 1)];
/** 100 × 8 = 800, 800 + 7 = 807: misses the target. */
const try807 = [step(0, "*", 1), step(6, "+", 2)];
/** 100 × 8 = 800, 800 + 5 = 805, 805 − 2 = 803: solves with 4 numbers. */
const solveWithFour = [step(0, "*", 1), step(6, "+", 3), step(7, "-", 5)];

const notStarted: TargetProgress = { started: false, steps: [] };
const started: TargetProgress = { started: true, steps: [] };
const solved: TargetProgress = { started: true, steps: puzzle803.solution };

describe("Playing a Target puzzle", () => {
  it("starts unstarted, and is started once the player makes a step", () => {
    expect(startProgress()).toEqual(notStarted);
    expect(STARTED_PROGRESS).toEqual(started);
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(STARTED_PROGRESS)).toBe(true);
  });

  it("records the try that makes the target as the play's solve", () => {
    expect(progressSolvedBy(puzzle803, puzzle803.solution)).toEqual(solved);
    expect(hasStarted(solved)).toBe(true);
  });

  it("is started by the first step that doesn't solve it, and solved by a step that makes the target", () => {
    expect(progressAfterStep(puzzle803, startProgress(), try108)).toEqual(started);
    expect(progressAfterStep(puzzle803, STARTED_PROGRESS, try807)).toEqual(started);
    expect(progressAfterStep(puzzle803, startProgress(), puzzle803.solution)).toEqual(solved);
    expect(progressAfterStep(puzzle803, STARTED_PROGRESS, puzzle803.solution)).toEqual(solved);
  });

  it("never overwrites a solve or marks empty steps as started", () => {
    expect(progressAfterStep(puzzle803, startProgress(), [])).toEqual(notStarted);
    expect(progressAfterStep(puzzle803, solved, solveWithFour)).toEqual(solved);
    expect(progressAfterStep(puzzle803, solved, try108)).toEqual(solved);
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

  it("reads a play whose last try missed as started but not yet solved", () => {
    expect(readProgress(puzzle803, { tries: [try108, try807], revealed: false })).toEqual(started);
  });

  it("reads a play with no tries as not started", () => {
    expect(readProgress(puzzle803, { tries: [], revealed: false })).toEqual(notStarted);
  });

  it("rejects retired banked-tries for new saves while keeping stored progress readable", () => {
    const banked = { tries: [try108, puzzle803.solution], revealed: false };

    expect(parseProgress(puzzle803, banked)).toBeUndefined();
    expect(targetRules.validateProgress(puzzle803, banked, undefined, undefined)).toBeUndefined();
    expect(targetRules.parseStoredProgress(puzzle803, banked)).toEqual(solved);
  });

  it.each([
    ["a last try the rules refuse", { tries: [try108, [step(2, "/", 4)]], revealed: false }],
    ["a last try that isn't a try", { tries: [try108, []], revealed: false }],
    ["an earlier try that isn't a try", { tries: [[{ left: 0 }], puzzle803.solution], revealed: false }],
    ["tries that aren't a list", { tries: puzzle803.solution, revealed: false }],
    ["more tries than the cap", { tries: Array.from({ length: 101 }, () => try108), revealed: false }],
    ["no reveal flag", { tries: [puzzle803.solution] }],
    ["a reveal", { tries: [puzzle803.solution], revealed: true }],
  ])("refuses %s, so a corrupt play is never read as unsolved", (_, stored) => {
    expect(readProgress(puzzle803, stored)).toBeUndefined();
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
