import { describe, expect, it } from "vitest";

import { parsePuzzle, repeatKeyOf } from "./puzzle";
import { puzzle803, step } from "./test-puzzles";

describe("Reading a Target puzzle definition", () => {
  it("accepts six numbers, a target from 101 to 999, a par and solution steps", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(puzzle803)))).toEqual(puzzle803);
  });

  it("strips extra fields from solution steps and copies the numbers array", () => {
    const input = {
      numbers: [...puzzle803.numbers],
      target: puzzle803.target,
      par: puzzle803.par,
      solution: puzzle803.solution.map((item) => ({ ...item, extra: "dropped" })),
    };

    const parsed = parsePuzzle(input);
    input.numbers[0] = 99;

    expect(parsed).toEqual(puzzle803);
  });

  it.each([
    ["five numbers", { ...puzzle803, numbers: [100, 8, 7, 5, 3] }],
    ["a fraction", { ...puzzle803, numbers: [100, 8, 7, 5, 3, 2.5] }],
    ["a zero", { ...puzzle803, numbers: [100, 8, 7, 5, 3, 0] }],
    ["a number over 100", { ...puzzle803, numbers: [101, 8, 7, 5, 3, 2] }],
    ["a target under 101", { ...puzzle803, target: 100 }],
    ["a target over 999", { ...puzzle803, target: 1000 }],
    ["no par", { ...puzzle803, par: undefined }],
    ["a par of 1", { ...puzzle803, par: 1 }],
    ["a par over six", { ...puzzle803, par: 7 }],
    ["no solution", { ...puzzle803, solution: [] }],
    ["a solution that doesn't make the target", { ...puzzle803, target: 804 }],
    ["a solution the rules refuse", { ...puzzle803, solution: [step(0, "*", 0)] }],
    ["a solution that doesn't use par numbers", { ...puzzle803, par: 4 }],
    ["an unknown operator", { ...puzzle803, solution: [{ left: 0, operator: "^", right: 1 }] }],
    ["a step without a number id", { ...puzzle803, solution: [{ left: "100", operator: "+", right: 1 }] }],
    ["not an object", "803"],
    ["an array", []],
  ])("refuses a definition with %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });
});

describe("A Target puzzle's repeat key", () => {
  it("is its numbers largest first, then its target, so the same deal in another order is a repeat", () => {
    const reordered = { ...puzzle803, numbers: [2, 3, 5, 7, 8, 100] };

    expect(repeatKeyOf(puzzle803)).toBe("100 8 7 5 3 2 803");
    expect(repeatKeyOf(reordered)).toBe(repeatKeyOf(puzzle803));
  });

  it("differs for the same numbers with another target", () => {
    expect(repeatKeyOf({ ...puzzle803, target: 804 })).not.toBe(repeatKeyOf(puzzle803));
  });
});
