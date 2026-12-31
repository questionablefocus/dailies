import { describe, expect, it } from "vitest";

import { isDealable } from "./deal";

describe("Target deal validation", () => {
  it.each([
    ["six small numbers with up to two copies each", [1, 1, 2, 2, 10, 10]],
    ["four large numbers and two small numbers", [100, 75, 50, 25, 3, 3]],
    ["one large number and five distinct small numbers", [100, 8, 7, 5, 3, 2]],
  ])("accepts %s", (_, numbers) => {
    expect(isDealable(numbers)).toBe(true);
  });

  it.each([
    ["fewer than six numbers", [100, 8, 7, 5, 3]],
    ["more than six numbers", [100, 8, 7, 5, 3, 2, 1]],
    ["an empty list", []],
    ["three copies of a small number", [100, 8, 5, 5, 5, 2]],
    ["a repeated large number", [100, 100, 7, 5, 3, 2]],
    ["a number outside the deck", [100, 11, 7, 5, 3, 2]],
    ["zero", [100, 8, 7, 5, 3, 0]],
    ["a non-integer", [100, 8, 7, 5, 3, 2.5]],
  ])("rejects %s", (_, numbers) => {
    expect(isDealable(numbers)).toBe(false);
  });
});
