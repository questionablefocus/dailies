import { describe, expect, it } from "vitest";

import { shuffleLetters } from "./letters";

function sequence(...values: number[]) {
  let index = 0;
  return () => values[index++ % values.length]!;
}

describe("Shuffling the Wordsmith letters", () => {
  const letters = ["a", "c", "e", "l", "n", "r", "t"];

  it("shows the same seven letters in a new order", () => {
    const shuffled = shuffleLetters(letters, sequence(0.1, 0.7, 0.3, 0.9, 0.5, 0.2));

    expect(shuffled).not.toEqual(letters);
    expect(shuffled).toHaveLength(letters.length);
    expect(shuffled).toEqual(expect.arrayContaining(letters));
  });

  it("gives the same order for the same random numbers", () => {
    const first = shuffleLetters(letters, sequence(0.4, 0.8, 0.15));
    const second = shuffleLetters(letters, sequence(0.4, 0.8, 0.15));

    expect(first).toEqual(second);
  });

  it("leaves the original letters untouched", () => {
    shuffleLetters(letters, sequence(0.2, 0.8, 0.5));

    expect(letters).toEqual(["a", "c", "e", "l", "n", "r", "t"]);
  });
});
