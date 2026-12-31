import { describe, expect, it } from "vitest";

import { summarizeOutcome as wordsmith } from "./anagram/summary";
import { summarizeOutcome as numberCross } from "./number-cross/summary";
import { summarizeOutcome as sudoku } from "./sudoku/summary";
import { summarizeOutcome as sumStrike } from "./sum-strike/summary";
import { summarizeOutcome as target } from "./target/summary";
import { summarizeOutcome as guesswork } from "./word-guess/summary";

describe("a finished play summed up for friends", () => {
  it("is the guesses a Guesswork win took, or a miss", () => {
    expect(guesswork({ solved: true, guesses: 4 })).toBe("Solved in 4");
    expect(guesswork({ solved: true, guesses: 1 })).toBe("Solved in 1");
    expect(guesswork({ solved: false, guesses: 6 })).toBe("Missed");
  });

  it("is a done Wordsmith's milestone and words, never the words themselves", () => {
    const done = { score: 61, pangramsFound: 1, goalWordsFound: 7, bonusWordsFound: 2 };

    expect(wordsmith({ ...done, words: 23, milestone: "wordy" })).toBe("Done · Wordy · 23 words");
    expect(wordsmith({ ...done, words: 1, milestone: "every-word" })).toBe("Done · Every word · 1 word");
  });

  it("is a solved Target's numbers against par", () => {
    expect(target({ solved: true, numbersUsed: 4, par: 4 })).toBe("Solved · 4 numbers, on par");
    expect(target({ solved: true, numbersUsed: 5, par: 3 })).toBe("Solved · 5 numbers, 2 over par");
    expect(target({ solved: true, numbersUsed: 1, par: 1 })).toBe("Solved · 1 number, on par");
  });

  it("is the lives a solved Sum Strike or Number Cross had left", () => {
    expect(sumStrike({ solved: true, mistakes: 1, restarts: 0 })).toBe("Solved · 2 lives left");
    expect(sumStrike({ solved: true, mistakes: 2, restarts: 3 })).toBe("Solved · 1 life left");
    expect(numberCross({ solved: true, mistakes: 0, restarts: 0, size: "small" })).toBe("Solved · 3 lives left");
  });

  it("is just solved for Sudoku, whatever its difficulty", () => {
    expect(sudoku({ solved: true, difficulty: "expert" })).toBe("Solved");
  });
});
