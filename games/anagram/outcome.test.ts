import { describe, expect, it } from "vitest";

import { goalWordsOf } from "./goal-words";
import { countsTowardStreak, isDone, isFinished, outcomeOf, parseOutcome } from "./outcome";
import { centralPuzzle } from "./test-puzzles";

/** centralPuzzle's goal words: every word but two of its four-letter words. */
const goalWords = [...goalWordsOf(centralPuzzle)];
const wordsOutsideGoal = centralPuzzle.words.filter((word) => !goalWords.includes(word));

describe("Wordsmith outcome", () => {
  it("summarises words, score, milestone, pangrams and goal words found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: ["rental", "central"], bonusWords: [] });

    expect(outcome).toEqual({
      words: 2,
      score: 20,
      milestone: "wordsmith",
      pangramsFound: 1,
      goalWordsFound: 2,
      bonusWordsFound: 0,
    });
  });

  it("starts at Warming up with nothing found", () => {
    expect(outcomeOf(centralPuzzle, { foundWords: [], bonusWords: [] })).toEqual({
      words: 0,
      score: 0,
      milestone: "warming-up",
      pangramsFound: 0,
      goalWordsFound: 0,
      bonusWordsFound: 0,
    });
  });

  it("is done once every goal word is found, with words outside the goal still scoring", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: [...wordsOutsideGoal, ...goalWords], bonusWords: [] });

    expect(outcome).toMatchObject({ words: 9, score: 39, milestone: "every-word", goalWordsFound: 7 });
    expect(isDone(outcome)).toBe(true);
  });

  it("isn't done with words outside the goal, however many", () => {
    const outcome = outcomeOf(centralPuzzle, {
      foundWords: [...wordsOutsideGoal, ...goalWords.slice(1)],
      bonusWords: [],
    });

    expect(outcome).toMatchObject({ goalWordsFound: 6 });
    expect(isDone(outcome)).toBe(false);
  });
});

describe("Wordsmith finishing the day", () => {
  it("finishes and counts toward the streak once every goal word is found", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: goalWords, bonusWords: [] });

    expect(isFinished(outcome)).toBe(true);
    expect(countsTowardStreak(outcome)).toBe(true);
  });

  it("doesn't finish or count before then, whatever the milestone", () => {
    const outcome = outcomeOf(centralPuzzle, { foundWords: goalWords.slice(1), bonusWords: [] });

    expect(outcome.milestone).toBe("lexicon");
    expect(isFinished(outcome)).toBe(false);
    expect(countsTowardStreak(outcome)).toBe(false);
  });
});

describe("Wordsmith stored outcomes", () => {
  it("reads an outcome with goal progress and bonus words", () => {
    const stored = {
      words: 7,
      score: 37,
      milestone: "lexicon",
      pangramsFound: 1,
      goalWordsFound: 7,
      bonusWordsFound: 2,
    } as const;

    expect(parseOutcome(stored)).toEqual(stored);
  });

  it("reads an outcome saved before bonus words as having found none", () => {
    const before = { words: 7, score: 37, milestone: "lexicon", pangramsFound: 1, goalWordsFound: 7 };

    expect(parseOutcome(before)).toEqual({ ...before, bonusWordsFound: 0 });
    expect(parseOutcome({ ...before, bonusWordsFound: -1 })).toBeUndefined();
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

    expect(parseOutcome(before)).toEqual({ ...before, goalWordsFound: 0, bonusWordsFound: 0 });
    expect(parseOutcome(everyWord)).toEqual({ ...everyWord, goalWordsFound: 7, bonusWordsFound: 0 });
  });

  it.each([
    ["more pangrams than words", { words: 1, score: 14, milestone: "wordy", pangramsFound: 2, goalWordsFound: 1 }],
    ["more goal words than words", { words: 2, score: 10, milestone: "wordy", pangramsFound: 0, goalWordsFound: 3 }],
    [
      "words found with zero score",
      { words: 1, score: 0, milestone: "warming-up", pangramsFound: 0, goalWordsFound: 0 },
    ],
    [
      "zero words with positive score",
      { words: 0, score: 5, milestone: "warming-up", pangramsFound: 0, goalWordsFound: 0 },
    ],
    [
      "unsafe integer score",
      { words: 1, score: Number.MAX_SAFE_INTEGER + 1, milestone: "every-word", pangramsFound: 0, goalWordsFound: 1 },
    ],
    ["Infinity score", { words: 1, score: Infinity, milestone: "every-word", pangramsFound: 0, goalWordsFound: 1 }],
    ["an array", []],
  ])("refuses inconsistent or malformed outcomes: %s", (_, stored) => {
    expect(parseOutcome(stored)).toBeUndefined();
  });
});
