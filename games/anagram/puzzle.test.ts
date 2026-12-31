import { describe, expect, it } from "vitest";

import { parsePuzzle } from "./puzzle";
import { centralPuzzle, centralPuzzleWithBonusWords } from "./test-puzzles";

const goalWords = ["race", "acre", "lace", "crane", "trace", "react", "rental"];
const centralWithGoalWords = { ...centralPuzzle, goalWords };

describe("parsing a Wordsmith puzzle definition", () => {
  it("accepts a well-formed puzzle", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(centralPuzzle)))).toEqual(centralPuzzle);
  });

  it("accepts a puzzle with its goal words stored", () => {
    expect(parsePuzzle(centralWithGoalWords)).toEqual(centralWithGoalWords);
  });

  it("reads a puzzle published before bonus words as having none", () => {
    const { bonusWords: _, ...publishedBefore } = centralWithGoalWords;

    expect(parsePuzzle(publishedBefore)).toEqual({ ...publishedBefore, bonusWords: [] });
  });

  it("accepts a puzzle with its bonus words stored", () => {
    const published = { ...centralPuzzleWithBonusWords, goalWords };

    expect(parsePuzzle(JSON.parse(JSON.stringify(published)))).toEqual(published);
  });

  it.each([
    ["is not an object", "central"],
    ["is an array", []],
    ["has six letters", { ...centralPuzzle, letters: ["a", "c", "e", "l", "n", "r"] }],
    ["repeats a letter", { ...centralPuzzle, letters: ["a", "a", "e", "l", "n", "r", "t"] }],
    [
      "has more than seven letters with duplicates and an off-puzzle pangram",
      {
        ...centralPuzzle,
        letters: ["a", "a", "c", "e", "l", "n", "r", "t"],
        words: [...centralPuzzle.words, "centralx"],
        pangrams: ["centralx"],
      },
    ],
    ["has letters out of alphabetical order", { ...centralPuzzle, letters: ["c", "a", "e", "l", "n", "r", "t"] }],
    ["has a non-string word", { ...centralPuzzle, words: [...centralPuzzle.words, 7] }],
    ["has a duplicate word", { ...centralPuzzle, words: [...centralPuzzle.words, "race"] }],
    ["has a word shorter than 4 letters", { ...centralPuzzle, words: [...centralPuzzle.words, "ace"] }],
    ["has a word with letters outside the puzzle", { ...centralPuzzle, words: [...centralPuzzle.words, "crank"] }],
    ["has fewer words than goal words", { ...centralPuzzle, words: centralPuzzle.words.slice(0, 6) }],
    ["has no pangram", { ...centralPuzzle, pangrams: [] }],
    ["has a duplicate pangram", { ...centralPuzzle, pangrams: ["central", "central"] }],
    ["has a pangram that is not a word", { ...centralPuzzle, pangrams: ["centrals"] }],
    ["has a bonus word that is also a word", { ...centralPuzzle, bonusWords: ["eclat", "race"] }],
    ["has a duplicate bonus word", { ...centralPuzzle, bonusWords: ["eclat", "eclat"] }],
    ["has a bonus word with letters outside the puzzle", { ...centralPuzzle, bonusWords: ["crank"] }],
    ["has a bonus word shorter than 4 letters", { ...centralPuzzle, bonusWords: ["ace"] }],
    ["has bonus words that aren't a list of words", { ...centralPuzzle, bonusWords: "eclat" }],
    ["has a pangram that doesn't use every letter", { ...centralPuzzle, pangrams: ["central", "rental"] }],
    ["has no max score", { ...centralPuzzle, maxScore: undefined }],
    ["has zero max score", { ...centralPuzzle, maxScore: 0 }],
    ["has negative max score", { ...centralPuzzle, maxScore: -5 }],
    ["has fractional max score", { ...centralPuzzle, maxScore: 39.5 }],
    ["has unsafe integer max score", { ...centralPuzzle, maxScore: Number.MAX_SAFE_INTEGER + 1 }],
    ["has Infinity max score", { ...centralPuzzle, maxScore: Infinity }],
    ["has NaN max score", { ...centralPuzzle, maxScore: NaN }],
    ["has six goal words", { ...centralWithGoalWords, goalWords: goalWords.slice(1) }],
    ["repeats a goal word", { ...centralWithGoalWords, goalWords: [...goalWords.slice(1), "acre"] }],
    [
      "has goal words not sorted shortest first",
      { ...centralWithGoalWords, goalWords: ["rental", "race", "acre", "lace", "crane", "trace", "react"] },
    ],
    [
      "has a goal word that isn't one of its words",
      { ...centralWithGoalWords, goalWords: [...goalWords.slice(1), "cart"] },
    ],
    [
      "has a goal word shorter than 4 letters",
      { ...centralPuzzle, words: [...centralPuzzle.words, "ace"], goalWords: [...goalWords.slice(1), "ace"] },
    ],
    ["has goal words that aren't a list", { ...centralWithGoalWords, goalWords: "race" }],
  ])("rejects a definition that %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });
});
