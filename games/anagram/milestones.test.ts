import { describe, expect, it } from "vitest";

import { milestoneProgress } from "./milestones";

function milestoneAt(maxScore: number, score: number) {
  const progress = milestoneProgress(maxScore, score);
  return { current: progress.current.name, next: progress.next?.name, pointsToNext: progress.pointsToNext };
}

describe("Wordsmith milestones", () => {
  it("starts every player on Warming up", () => {
    expect(milestoneAt(34, 0)).toEqual({ current: "Warming up", next: "Getting going", pointsToNext: 2 });
  });

  describe("on a small puzzle (max score 34), thresholds round up", () => {
    it.each([
      [1, "Warming up", "Getting going", 1],
      [2, "Getting going", "On a roll", 4],
      [5, "Getting going", "On a roll", 1],
      [6, "On a roll", "Wordy", 5],
      [10, "On a roll", "Wordy", 1],
      [11, "Wordy", "Wordsmith", 6],
      [17, "Wordsmith", "Lexicon", 9],
      [25, "Wordsmith", "Lexicon", 1],
      [26, "Lexicon", "Every word", 8],
      [33, "Lexicon", "Every word", 1],
    ])("with %i points the player is on %s, heading for %s (%i to go)", (score, current, next, pointsToNext) => {
      expect(milestoneAt(34, score)).toEqual({ current, next, pointsToNext });
    });
  });

  describe("on a large puzzle (max score 400)", () => {
    it.each([
      [19, "Warming up"],
      [20, "Getting going"],
      [59, "Getting going"],
      [60, "On a roll"],
      [119, "On a roll"],
      [120, "Wordy"],
      [199, "Wordy"],
      [200, "Wordsmith"],
      [299, "Wordsmith"],
      [300, "Lexicon"],
      [399, "Lexicon"],
    ])("with %i points the player is on %s", (score, current) => {
      expect(milestoneAt(400, score).current).toBe(current);
    });
  });

  it("reaches a milestone exactly at its share when the share is a whole number of points", () => {
    expect(milestoneAt(20, 3).current).toBe("On a roll");
  });

  it("reaches Every word only at the maximum score, with nothing left to reach", () => {
    expect(milestoneAt(400, 400)).toEqual({ current: "Every word", next: undefined, pointsToNext: 0 });
    expect(milestoneAt(34, 34)).toEqual({ current: "Every word", next: undefined, pointsToNext: 0 });
  });
});
