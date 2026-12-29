import { describe, expect, it } from "vitest";

import { applyStep, playTry, type Step, startTry, stepThrough, workThrough } from "./steps";
import { puzzle803, step } from "./test-puzzles";

/** Plays one step from the starting numbers, failing the test if it is refused. */
function playFirstStep(firstStep: Step) {
  const played = applyStep(startTry(puzzle803), firstStep);
  if (!played.accepted) throw new Error(`step refused: ${played.reason}`);
  return played;
}

describe("Combining two numbers in Target", () => {
  it("adds, subtracts, multiplies and divides two starting numbers", () => {
    expect(playFirstStep(step(0, "+", 1)).record.made.value).toBe(108);
    expect(playFirstStep(step(0, "-", 1)).record.made.value).toBe(92);
    expect(playFirstStep(step(0, "*", 1)).record.made.value).toBe(800);
    expect(playFirstStep(step(1, "/", 5)).record.made.value).toBe(4);
  });

  it("uses up both numbers and makes the result available as the next number", () => {
    const { tryInPlay } = playFirstStep(step(0, "*", 1));

    expect(tryInPlay.available.map(({ id, value }) => [id, value])).toEqual([
      [2, 7],
      [3, 5],
      [4, 3],
      [5, 2],
      [6, 800],
    ]);
  });

  it("only divides exactly", () => {
    expect(applyStep(startTry(puzzle803), step(2, "/", 4))).toEqual({ accepted: false, reason: "not_whole" });
  });

  it("refuses a subtraction that makes a negative number", () => {
    expect(applyStep(startTry(puzzle803), step(4, "-", 3))).toEqual({ accepted: false, reason: "not_positive" });
  });

  it("refuses a subtraction that makes zero", () => {
    expect(playTry(puzzle803, [step(3, "-", 5), step(6, "-", 4)])).toEqual({
      accepted: false,
      reason: "not_positive",
      stepIndex: 1,
    });
  });

  it("refuses a number that has already been used", () => {
    expect(playTry(puzzle803, [step(0, "*", 1), step(0, "+", 2)])).toEqual({
      accepted: false,
      reason: "unavailable_number",
      stepIndex: 1,
    });
  });

  it("refuses a number that hasn't been made yet", () => {
    expect(playTry(puzzle803, [step(6, "+", 2)])).toEqual({
      accepted: false,
      reason: "unavailable_number",
      stepIndex: 0,
    });
  });

  it("refuses combining a number with itself", () => {
    expect(playTry(puzzle803, [step(2, "+", 2)])).toEqual({ accepted: false, reason: "same_number", stepIndex: 0 });
  });
});

describe("Playing a whole try", () => {
  it("is worth its last step's result", () => {
    expect(playTry(puzzle803, [step(0, "+", 1), step(6, "-", 2)])).toEqual({
      accepted: true,
      result: { value: 101, numbersUsed: 3, reachedTarget: false },
    });
  });

  it("counts only the starting numbers in the result that made the target, not dead ends", () => {
    const steps = [step(2, "+", 3), step(0, "*", 1), step(7, "+", 4)];

    expect(playTry(puzzle803, steps)).toEqual({
      accepted: true,
      result: { value: 803, numbersUsed: 3, reachedTarget: true },
    });
  });

  it("counts every starting number that went into a result built from other results", () => {
    // (7 − 5) × 2 = 4, 100 × 8 = 800, 800 + 4 = 804
    const steps = [step(2, "-", 3), step(6, "*", 5), step(0, "*", 1), step(8, "+", 7)];

    expect(playTry(puzzle803, steps)).toEqual({
      accepted: true,
      result: { value: 804, numbersUsed: 5, reachedTarget: false },
    });
  });

  it("needs at least one step", () => {
    expect(playTry(puzzle803, [])).toEqual({ accepted: false, reason: "no_steps" });
  });

  it("ends as soon as a step makes the target", () => {
    const steps = [...puzzle803.solution, step(7, "-", 5)];

    expect(playTry(puzzle803, steps)).toEqual({ accepted: false, reason: "past_target", stepIndex: 2 });
  });
});

describe("Stepping through a try", () => {
  it("records each step with the numbers it combined, what it made and the numbers there were to pick from", () => {
    const stepped = stepThrough(puzzle803, puzzle803.solution);

    expect(stepped.accepted).toBe(true);
    if (!stepped.accepted) return;
    const [first, second] = stepped.record.steps;
    expect([first?.left.value, first?.step.operator, first?.right.value, first?.made.value]).toEqual([
      100,
      "*",
      8,
      800,
    ]);
    expect(first?.availableBefore.map(({ value }) => value)).toEqual([100, 8, 7, 5, 3, 2]);
    expect([second?.left.value, second?.right.value, second?.made.value]).toEqual([800, 3, 803]);
    expect(stepped.record.tryInPlay.available.map(({ value }) => value)).toEqual([7, 5, 2, 803]);
  });

  it("accepts no steps, leaving every starting number to use", () => {
    expect(stepThrough(puzzle803, [])).toMatchObject({ accepted: true, record: { steps: [] } });
  });

  it("refuses the first step the rules refuse", () => {
    expect(stepThrough(puzzle803, [step(0, "*", 1), step(2, "/", 4)])).toEqual({
      accepted: false,
      reason: "not_whole",
      stepIndex: 1,
    });
  });
});

describe("Working through a try the rules accepted", () => {
  it("gives the same record as stepping through it", () => {
    expect(stepThrough(puzzle803, puzzle803.solution)).toEqual({
      accepted: true,
      record: workThrough(puzzle803, puzzle803.solution),
    });
  });

  it("fails loudly when the rules refuse it", () => {
    expect(() => workThrough(puzzle803, [step(2, "/", 4)])).toThrow("now refused (not_whole)");
  });
});
