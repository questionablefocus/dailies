import { describe, expect, it } from "vitest";

import { scoreWord, totalScore } from "./scoring";

describe("Wordsmith scoring", () => {
  it("scores a four-letter (or shorter) word as one point", () => {
    expect(scoreWord("care")).toBe(1);
    expect(scoreWord("car")).toBe(1);
  });

  it("scores longer words one point per letter", () => {
    expect(scoreWord("crane")).toBe(5);
  });

  it("adds a bonus for a pangram", () => {
    expect(scoreWord("central")).toBe(14);
  });

  it("sums the score of every word", () => {
    expect(totalScore(["care", "crane", "central"])).toBe(20);
  });
});
