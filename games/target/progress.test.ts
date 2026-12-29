import { describe, expect, it } from "vitest";

import { targetRules } from "./index";
import { outcomeOf } from "./outcome";
import {
  extendsProgress,
  hasStarted,
  MAX_TRIES,
  startProgress,
  submitTry,
  type TargetProgress,
  replayProgress,
} from "./progress";
import type { Step } from "./steps";
import { puzzle803, step } from "./test-puzzles";

/** 100 + 8 = 108: 695 away. */
const try108 = [step(0, "+", 1)];
/** 100 × 7 = 700: 103 away. */
const try700 = [step(0, "*", 2)];
/** 100 × 8 = 800, 800 + 7 = 807: 4 away. */
const try807 = [step(0, "*", 1), step(6, "+", 2)];

function playTries(...tries: Step[][]): TargetProgress {
  return tries.reduce((progress, steps) => {
    const submission = submitTry(puzzle803, progress, steps);
    if (!submission.accepted) throw new Error(`try refused: ${submission.reason}`);
    return submission.progress;
  }, startProgress());
}

/** Progress as stored when players could give up and reveal a solution. */
function revealedEarlier(progress: TargetProgress): TargetProgress {
  return { ...progress, revealed: true };
}

describe("Recording a try in Target", () => {
  it("solves the puzzle with a try that makes the target", () => {
    const submission = submitTry(puzzle803, startProgress(), puzzle803.solution);

    expect(submission).toEqual({
      accepted: true,
      progress: { tries: [puzzle803.solution], revealed: false },
      result: { value: 803, numbersUsed: 3, reachedTarget: true },
    });
  });

  it("banks a try that doesn't make the target as the closest so far", () => {
    const progress = playTries(try108, try700);

    expect(progress.tries).toEqual([try108, try700]);
    expect(outcomeOf(puzzle803, progress)).toMatchObject({ solved: false, tries: 2, closestAway: 103 });
  });

  it("refuses to bank a try that isn't closer than the closest so far", () => {
    const progress = playTries(try700);

    expect(submitTry(puzzle803, progress, try108)).toEqual({ accepted: false, reason: "not_closer" });
    expect(submitTry(puzzle803, progress, try700)).toEqual({ accepted: false, reason: "not_closer" });
  });

  it("only records a try that makes the target once every other try has been banked", () => {
    // Stands in for 49 tries banked closer each time: the next try only depends on the count and the last one.
    const progress = { tries: Array.from({ length: MAX_TRIES - 1 }, () => try108), revealed: false };

    expect(submitTry(puzzle803, progress, try807)).toEqual({ accepted: false, reason: "too_many_tries" });
    expect(submitTry(puzzle803, progress, puzzle803.solution)).toMatchObject({ accepted: true });
  });

  it("passes on why a step was refused, and which step", () => {
    expect(submitTry(puzzle803, startProgress(), [step(2, "/", 4)])).toEqual({
      accepted: false,
      reason: "not_whole",
      stepIndex: 0,
    });
  });

  it("records nothing after the puzzle is solved", () => {
    const progress = playTries(puzzle803.solution);

    expect(submitTry(puzzle803, progress, try807)).toEqual({ accepted: false, reason: "finished" });
  });

  it("records nothing after a solution was revealed, before Reveal was removed", () => {
    expect(submitTry(puzzle803, revealedEarlier(playTries(try108)), puzzle803.solution)).toEqual({
      accepted: false,
      reason: "finished",
    });
  });
});

describe("Starting a Target play", () => {
  it("has started once a try is recorded", () => {
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(playTries(try108))).toBe(true);
  });
});

describe("Re-checking saved Target progress", () => {
  it("accepts progress made with the rules", () => {
    const progress = playTries(try108, try807);

    expect(replayProgress(puzzle803, JSON.parse(JSON.stringify(progress)))).toEqual({ valid: true, progress });
  });

  it("keeps only the step fields a client sent", () => {
    const snapshot = { tries: [[{ ...step(0, "+", 1), note: "hi" }]], revealed: false };

    expect(replayProgress(puzzle803, snapshot)).toEqual({ valid: true, progress: playTries(try108) });
  });

  it.each([
    ["not an object", "tries"],
    ["no reveal flag", { tries: [] }],
    ["a step that isn't a step", { tries: [[{ left: 0, operator: "%", right: 1 }]], revealed: false }],
    ["an empty try", { tries: [[]], revealed: false }],
    [
      "more steps than six numbers allow",
      { tries: [Array.from({ length: 6 }, () => step(0, "+", 1))], revealed: false },
    ],
    ["more than 50 tries", { tries: Array.from({ length: MAX_TRIES + 1 }, () => try108), revealed: false }],
  ])("refuses progress with %s", (_, snapshot) => {
    expect(replayProgress(puzzle803, snapshot)).toEqual({ valid: false, reason: "malformed" });
  });

  it("refuses a tampered step, saying which try and step", () => {
    const snapshot = { tries: [try108, [step(0, "*", 1), step(6, "+", 6)]], revealed: false };

    expect(replayProgress(puzzle803, snapshot)).toEqual({
      valid: false,
      reason: "same_number",
      tryIndex: 1,
      stepIndex: 1,
    });
  });

  it("refuses a banked try that isn't closer than the one before", () => {
    expect(replayProgress(puzzle803, { tries: [try700, try108], revealed: false })).toEqual({
      valid: false,
      reason: "not_closer",
      tryIndex: 1,
    });
  });

  it("refuses tries after a solve", () => {
    expect(replayProgress(puzzle803, { tries: [puzzle803.solution, try807], revealed: false })).toEqual({
      valid: false,
      reason: "finished",
      tryIndex: 1,
    });
  });

  it("refuses a reveal, since players can no longer reveal a solution", () => {
    expect(replayProgress(puzzle803, { tries: [try108], revealed: true })).toEqual({
      valid: false,
      reason: "reveal_removed",
    });
  });
});

describe("Reading Target progress stored before Reveal was removed", () => {
  it("reads a reveal, finishing the play unsolved with the closest banked try", () => {
    const stored = { tries: [try807], revealed: true };

    expect(replayProgress(puzzle803, stored, "read")).toEqual({ valid: true, progress: stored });
    expect(outcomeOf(puzzle803, revealedEarlier(playTries(try807)))).toMatchObject({
      solved: false,
      revealed: true,
      closestAway: 4,
    });
  });

  it("is read back from storage, but saved again only over the same stored reveal", () => {
    const stored = { tries: [try807], revealed: true };

    expect(targetRules.parseStoredProgress(puzzle803, stored)).toEqual(stored);
    expect(targetRules.validateProgress(puzzle803, stored, undefined)).toBeUndefined();
    expect(targetRules.validateProgress(puzzle803, stored, playTries(try807))).toBeUndefined();
    expect(targetRules.validateProgress(puzzle803, stored, stored)).toEqual(stored);
  });

  it("refuses a reveal after a solve", () => {
    expect(replayProgress(puzzle803, { tries: [puzzle803.solution], revealed: true }, "read")).toEqual({
      valid: false,
      reason: "revealed_after_solve",
    });
  });
});

describe("Moving saved Target progress forward", () => {
  it("allows adding tries", () => {
    expect(extendsProgress(playTries(try108), playTries(try108, try807))).toBe(true);
  });

  it("refuses adding a reveal", () => {
    const saved = playTries(try108);

    expect(extendsProgress(saved, revealedEarlier(saved))).toBe(false);
  });

  it("refuses dropping or changing a saved try", () => {
    const saved = playTries(try108, try700);

    expect(extendsProgress(saved, playTries(try108))).toBe(false);
    expect(extendsProgress(saved, playTries(try108, try807))).toBe(false);
  });

  it("refuses banking a try after a solution was revealed, before Reveal was removed", () => {
    const saved = revealedEarlier(playTries(try108));
    const closerAfterTheReveal = { tries: [try108, try807], revealed: true };

    expect(extendsProgress(saved, closerAfterTheReveal)).toBe(false);
    expect(extendsProgress(saved, saved)).toBe(true);
  });

  it("refuses taking back a reveal made before Reveal was removed", () => {
    const saved = revealedEarlier(playTries(try108));

    expect(extendsProgress(saved, playTries(try108))).toBe(false);
  });
});
