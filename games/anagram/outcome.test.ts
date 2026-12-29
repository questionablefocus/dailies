import { describe, expect, it } from "vitest";

import { countsTowardStreak, outcomeOf } from "./outcome";
import { shareText } from "./share";
import { centralPuzzle } from "./test-puzzles";

describe("Wordsmith outcome", () => {
  it("summarises words, score, milestone and pangrams found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: ["race", "central"] });

    expect(outcome).toEqual({ words: 2, score: 15, milestone: "wordy", pangramsFound: 1 });
  });

  it("starts at Warming up with nothing found", () => {
    expect(outcomeOf(centralPuzzle, { foundWords: [] })).toEqual({
      words: 0,
      score: 0,
      milestone: "warming-up",
      pangramsFound: 0,
    });
  });
});

describe("Wordsmith daily streak", () => {
  it("doesn't count a play that is still Warming up", () => {
    expect(countsTowardStreak(outcomeOf(centralPuzzle, { foundWords: ["race"] }))).toBe(false);
  });

  it("counts a play once it reaches Getting going", () => {
    expect(countsTowardStreak(outcomeOf(centralPuzzle, { foundWords: ["race", "acre"] }))).toBe(true);
  });

  it("counts a play that has gone further", () => {
    expect(countsTowardStreak(outcomeOf(centralPuzzle, { foundWords: ["central"] }))).toBe(true);
  });
});

describe("Wordsmith share text", () => {
  it("shows the puzzle number, milestone, words and points with a milestone bar", () => {
    const outcome = { words: 23, score: 61, milestone: "wordy", pangramsFound: 1 } as const;

    expect(shareText(12, outcome)).toBe("Wordsmith #12 · Wordy · 23 words · 61 pts\n🟨🟨🟨⬜⬜⬜");
  });

  it("uses singular words for a single word and point", () => {
    const outcome = { words: 1, score: 1, milestone: "warming-up", pangramsFound: 0 } as const;

    expect(shareText(3, outcome)).toBe("Wordsmith #3 · Warming up · 1 word · 1 pt\n⬜⬜⬜⬜⬜⬜");
  });

  it("fills the whole bar when every word is found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: centralPuzzle.words });

    expect(shareText(7, outcome)).toBe("Wordsmith #7 · Every word · 9 words · 39 pts\n🟨🟨🟨🟨🟨🟨");
  });
});
