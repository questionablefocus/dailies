import { describe, expect, it } from "vitest";

import { outcomeOf } from "./outcome";
import {
  extendsProgress,
  hasStarted,
  mergeProgress,
  startProgress,
  submitWord,
  replayProgress,
  type AnagramProgress,
} from "./progress";
import type { AnagramPuzzle } from "./puzzle";
import { centralPuzzle, centralPuzzleWithBonusWords } from "./test-puzzles";

function submitAll(words: string[], puzzle: AnagramPuzzle = centralPuzzle) {
  let progress = startProgress();
  const checks = words.map((word) => {
    const submission = submitWord(puzzle, progress, word);
    progress = submission.progress;
    return submission.check;
  });
  return { checks, progress };
}

describe("Submitting a word in Wordsmith", () => {
  it("accepts a word from the puzzle and adds it to the found words", () => {
    const { checks, progress } = submitAll(["crane"]);

    expect(checks[0]).toEqual({ accepted: true, kind: "scoring", word: "crane", points: 5, isPangram: false });
    expect(progress.foundWords).toEqual(["crane"]);
  });

  it("ignores surrounding spaces and capitals", () => {
    const { checks, progress } = submitAll(["  Trace "]);

    expect(checks[0]).toMatchObject({ accepted: true, word: "trace" });
    expect(progress.foundWords).toEqual(["trace"]);
  });

  it("accepts words that reuse a letter", () => {
    const { checks } = submitAll(["rental", "react"]);

    expect(checks.map((check) => check.accepted)).toEqual([true, true]);
  });

  it("marks a word that uses all seven letters as a pangram with a bonus", () => {
    const { checks } = submitAll(["central"]);

    expect(checks[0]).toEqual({ accepted: true, kind: "scoring", word: "central", points: 14, isPangram: true });
  });

  it("keeps found words in the order they were found", () => {
    const { progress } = submitAll(["race", "central", "acre"]);

    expect(progress.foundWords).toEqual(["race", "central", "acre"]);
  });

  it.each([
    ["car", "too_short"],
    ["", "too_short"],
    ["crate", "not_in_word_list"],
    ["clean", "not_in_word_list"],
    ["crank", "letters_not_in_puzzle"],
    ["race!", "letters_not_in_puzzle"],
  ])("rejects %j as %s without changing the found words", (word, reason) => {
    const { checks, progress } = submitAll([word]);

    expect(checks[0]).toMatchObject({ accepted: false, reason });
    expect(progress.foundWords).toEqual([]);
  });

  it("rejects a word the player has already found, however it is typed", () => {
    const { checks, progress } = submitAll(["lace", "LACE"]);

    expect(checks[1]).toEqual({ accepted: false, word: "lace", reason: "already_found" });
    expect(progress.foundWords).toEqual(["lace"]);
  });
});

describe("Bonus words in Wordsmith", () => {
  it("accepts one of the puzzle's bonus words as a bonus word, apart from the found words", () => {
    const { checks, progress } = submitAll(["race", "Eclat"], centralPuzzleWithBonusWords);

    expect(checks[1]).toEqual({ accepted: true, kind: "bonus", word: "eclat" });
    expect(progress).toEqual({ foundWords: ["race"], bonusWords: ["eclat"] });
  });

  it("starts a play with a bonus word alone, so it's saved", () => {
    expect(hasStarted(submitAll(["eclat"], centralPuzzleWithBonusWords).progress)).toBe(true);
  });

  it("doesn't change the score, milestone, goal words or done", () => {
    const words = ["race", "acre", "rental"];
    const withoutBonus = submitAll(words, centralPuzzleWithBonusWords).progress;
    const withBonus = submitAll([...words, "eclat", "lancer", "cantle"], centralPuzzleWithBonusWords).progress;

    expect(outcomeOf(centralPuzzleWithBonusWords, withBonus)).toEqual({
      ...outcomeOf(centralPuzzleWithBonusWords, withoutBonus),
      bonusWordsFound: 3,
    });
  });

  it("refuses a bonus word found twice, and words in neither list", () => {
    const { checks, progress } = submitAll(["eclat", "ECLAT", "clean"], centralPuzzleWithBonusWords);

    expect(checks.slice(1)).toEqual([
      { accepted: false, word: "eclat", reason: "already_found" },
      { accepted: false, word: "clean", reason: "not_in_word_list" },
    ]);
    expect(progress).toEqual({ foundWords: [], bonusWords: ["eclat"] });
  });

  it("refuses them on a puzzle published without bonus words, as before", () => {
    const { checks, progress } = submitAll(["eclat"]);

    expect(checks[0]).toEqual({ accepted: false, word: "eclat", reason: "not_in_word_list" });
    expect(progress).toEqual(startProgress());
  });

  it("checks bonus words in progress against the puzzle's, and never lets one score", () => {
    const submitted = { foundWords: ["race"], bonusWords: [" Lancer", "eclat"] };

    expect(replayProgress(centralPuzzleWithBonusWords, submitted)).toEqual({
      valid: true,
      progress: { foundWords: ["race"], bonusWords: ["lancer", "eclat"] },
    });
    expect(replayProgress(centralPuzzleWithBonusWords, { foundWords: ["eclat"] })).toEqual({
      valid: false,
      reason: "not_in_word_list",
      word: "eclat",
    });
  });

  it("drops a bonus word the puzzle doesn't accept as one, keeping the rest of the play, whether or not it has bonus words", () => {
    const progress = { foundWords: ["race"], bonusWords: ["eclat", "lancer", "acre", "clean", "lancer"] };
    const withoutEclat = { ...centralPuzzleWithBonusWords, bonusWords: ["cantle", "lancer"] };

    expect(replayProgress(withoutEclat, progress)).toEqual({
      valid: true,
      progress: { foundWords: ["race"], bonusWords: ["lancer"] },
    });
    expect(replayProgress(centralPuzzle, progress)).toEqual({
      valid: true,
      progress: { foundWords: ["race"], bonusWords: [] },
    });
  });

  it("still refuses a typed bonus word the puzzle no longer accepts", () => {
    const withoutEclat = { ...centralPuzzleWithBonusWords, bonusWords: ["cantle", "lancer"] };

    expect(submitWord(withoutEclat, startProgress(), "eclat").check).toEqual({
      accepted: false,
      word: "eclat",
      reason: "not_in_word_list",
    });
  });

  it("reads progress with more bonus words than the puzzle has left, after some were taken off it", () => {
    const allThree = { foundWords: ["race"], bonusWords: ["cantle", "eclat", "lancer"] };

    expect(replayProgress({ ...centralPuzzleWithBonusWords, bonusWords: ["lancer"] }, allThree)).toEqual({
      valid: true,
      progress: { foundWords: ["race"], bonusWords: ["lancer"] },
    });
  });

  it("reads progress saved before bonus words as having none", () => {
    expect(replayProgress(centralPuzzleWithBonusWords, { foundWords: ["race"] })).toEqual({
      valid: true,
      progress: { foundWords: ["race"], bonusWords: [] },
    });
  });

  it("moves forward and merges bonus words like found words", () => {
    const saved: AnagramProgress = { foundWords: ["race"], bonusWords: ["eclat"] };
    const elsewhere: AnagramProgress = { foundWords: ["acre", "lancer"], bonusWords: ["lancer", "eclat", "clean"] };

    const merged = mergeProgress(centralPuzzleWithBonusWords, saved, elsewhere);

    expect(merged).toEqual({ foundWords: ["race", "acre"], bonusWords: ["eclat", "lancer"] });
    expect(extendsProgress(saved, merged)).toBe(true);
    expect(extendsProgress(saved, { foundWords: ["race", "acre"], bonusWords: [] })).toBe(false);
  });
});

describe("Checking saved Wordsmith progress", () => {
  it("accepts progress made of words found in this puzzle, normalising casing and spaces", () => {
    expect(replayProgress(centralPuzzle, { foundWords: ["  Race ", "CENTRAL"] })).toEqual({
      valid: true,
      progress: { foundWords: ["race", "central"], bonusWords: [] },
    });
  });

  it("accepts progress with no words yet", () => {
    expect(replayProgress(centralPuzzle, { foundWords: [] })).toMatchObject({ valid: true });
  });

  it("rejects progress containing a word that isn't in this puzzle", () => {
    expect(replayProgress(centralPuzzle, { foundWords: ["race", "crate"] })).toEqual({
      valid: false,
      reason: "not_in_word_list",
      word: "crate",
    });
  });

  it("rejects progress that counts the same word twice", () => {
    expect(replayProgress(centralPuzzle, { foundWords: ["central", "race", "central"] })).toEqual({
      valid: false,
      reason: "already_found",
      word: "central",
    });
  });

  it.each([
    null,
    [],
    "race",
    {},
    { foundWords: "race" },
    { foundWords: ["race", 7] },
    { foundWords: [...centralPuzzle.words, "race"] },
    { foundWords: ["race"], bonusWords: "eclat" },
    { foundWords: ["race"], bonusWords: Array.from({ length: 201 }, () => "eclat") },
    { foundWords: ["a".repeat(100)] },
  ])("rejects a snapshot that isn't progress: %j", (snapshot) => {
    expect(replayProgress(centralPuzzle, snapshot)).toEqual({ valid: false, reason: "malformed" });
  });
});

const found = (...foundWords: string[]): AnagramProgress => ({ foundWords, bonusWords: [] });

describe("Progress that moves forward in Wordsmith", () => {
  it.each([
    ["adds words after the saved ones", found("acre"), found("acre", "care"), true],
    ["is the same as the saved progress", found("acre", "care"), found("acre", "care"), true],
    ["starts from nothing saved", found(), found("care"), true],
    ["drops a saved word", found("acre", "care"), found("acre"), false],
    ["reorders the saved words", found("acre", "care"), found("care", "acre"), false],
  ])("extends the saved progress when it %s: %s", (_, saved, next, expected) => {
    expect(extendsProgress(saved, next)).toBe(expected);
  });

  it("merges progress from elsewhere after the saved words, skipping words already found", () => {
    const merged = mergeProgress(centralPuzzle, found("acre", "care"), found("crane", "acre", "lace"));

    expect(merged).toEqual(found("acre", "care", "crane", "lace"));
    expect(extendsProgress(found("acre", "care"), merged)).toBe(true);
  });

  it("leaves out words from elsewhere that the rules don't accept", () => {
    expect(mergeProgress(centralPuzzle, found("acre"), found("clean", "race"))).toEqual(found("acre", "race"));
  });

  it("is idempotent when merging the same progress twice", () => {
    const saved = found("acre", "care");
    const other = found("crane", "acre", "lace");
    const once = mergeProgress(centralPuzzle, saved, other);

    expect(mergeProgress(centralPuzzle, saved, saved)).toEqual(saved);
    expect(mergeProgress(centralPuzzle, once, other)).toEqual(once);
  });
});
