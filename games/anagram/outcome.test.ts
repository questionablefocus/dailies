import { describe, expect, it } from "vitest";

import { goalWordsOf } from "./goal-words";
import { countsTowardStreak, isDone, isFinished, outcomeOf, parseOutcome } from "./outcome";
import { shareText } from "./share";
import { centralPuzzle } from "./test-puzzles";

/** centralPuzzle's goal words: every word but two of its four-letter words. */
const goalWords = [...goalWordsOf(centralPuzzle)];
const puzzleUrl = "https://dailies.questionablefocus.com/anagram/2026-12-30";
const wordsOutsideGoal = centralPuzzle.words.filter((word) => !goalWords.includes(word));

describe("Wordsmith outcome", () => {
  it("summarises words, score, milestone, pangrams and goal words found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: ["rental", "central"] });

    expect(outcome).toEqual({
      words: 2,
      score: 20,
      milestone: "wordsmith",
      pangramsFound: 1,
      goalWordsFound: 2,
    });
  });

  it("starts at Warming up with nothing found", () => {
    expect(outcomeOf(centralPuzzle, { foundWords: [] })).toEqual({
      words: 0,
      score: 0,
      milestone: "warming-up",
      pangramsFound: 0,
      goalWordsFound: 0,
    });
  });

  it("is done once every goal word is found, with words outside the goal still scoring", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: [...wordsOutsideGoal, ...goalWords] });

    expect(outcome).toMatchObject({ words: 9, score: 39, milestone: "every-word", goalWordsFound: 7 });
    expect(isDone(outcome)).toBe(true);
  });

  it("isn't done with words outside the goal, however many", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: [...wordsOutsideGoal, ...goalWords.slice(1)] });

    expect(outcome).toMatchObject({ goalWordsFound: 6 });
    expect(isDone(outcome)).toBe(false);
  });
});

describe("Wordsmith finishing the day", () => {
  it("finishes and counts toward the streak once every goal word is found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: goalWords });

    expect(isFinished(outcome)).toBe(true);
    expect(countsTowardStreak(outcome)).toBe(true);
  });

  it("doesn't finish or count before then, whatever the milestone", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: goalWords.slice(1) });

    expect(outcome.milestone).toBe("lexicon");
    expect(isFinished(outcome)).toBe(false);
    expect(countsTowardStreak(outcome)).toBe(false);
  });
});

describe("Wordsmith stored outcomes", () => {
  it("reads an outcome with goal progress", () => {
    const stored = {
      words: 7,
      score: 37,
      milestone: "lexicon",
      pangramsFound: 1,
      goalWordsFound: 7,
    } as const;

    expect(parseOutcome(stored)).toEqual(stored);
  });

  it("refuses goal progress that isn't a count of up to 7 words", () => {
    const outcome = { words: 7, score: 37, milestone: "lexicon", pangramsFound: 1 };

    expect(parseOutcome({ ...outcome, goalWordsFound: 8 })).toBeUndefined();
    expect(parseOutcome({ ...outcome, goalWordsFound: -1 })).toBeUndefined();
    expect(parseOutcome({ ...outcome, goalWordsFound: "7" })).toBeUndefined();
  });

  it("reads an outcome saved before goal words as not done, unless every word was found", () => {
    const before = { words: 2, score: 15, milestone: "wordy", pangramsFound: 1 };
    const everyWord = { words: 9, score: 39, milestone: "every-word", pangramsFound: 1 };

    expect(parseOutcome(before)).toEqual({ ...before, goalWordsFound: 0 });
    expect(parseOutcome(everyWord)).toEqual({ ...everyWord, goalWordsFound: 7 });
  });
});

describe("Wordsmith share text", () => {
  it("shows the goal words found, milestone and words, with a milestone bar", () => {
    const outcome = {
      words: 23,
      score: 61,
      milestone: "wordy",
      pangramsFound: 1,
      goalWordsFound: 4,
    } as const;

    expect(shareText(12, outcome, puzzleUrl)).toBe(
      `Wordsmith #12 · 4/7 · Wordy · 23 words\n🟨🟨🟨⬜⬜⬜\n${puzzleUrl}`,
    );
  });

  it("marks a play that is done", () => {
    const outcome = {
      words: 23,
      score: 61,
      milestone: "wordy",
      pangramsFound: 1,
      goalWordsFound: 7,
    } as const;

    expect(shareText(12, outcome, puzzleUrl)).toBe(
      `Wordsmith #12 ✅ 7/7 · Wordy · 23 words\n🟨🟨🟨⬜⬜⬜\n${puzzleUrl}`,
    );
  });

  it("uses the singular for a single word", () => {
    const outcome = {
      words: 1,
      score: 1,
      milestone: "warming-up",
      pangramsFound: 0,
      goalWordsFound: 1,
    } as const;

    expect(shareText(3, outcome, puzzleUrl)).toBe(
      `Wordsmith #3 · 1/7 · Warming up · 1 word\n⬜⬜⬜⬜⬜⬜\n${puzzleUrl}`,
    );
  });
});
