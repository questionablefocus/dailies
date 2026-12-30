import { describe, expect, it } from "vitest";

import { parsePuzzle } from "./puzzle";
import { centralPuzzle } from "./test-puzzles";

const goalWords = ["race", "acre", "lace", "crane", "trace", "react", "rental"];
const centralWithGoalWords = { ...centralPuzzle, goalWords };

describe("parsing a Wordsmith puzzle definition", () => {
  it("accepts a well-formed puzzle", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(centralPuzzle)))).toEqual(centralPuzzle);
  });

  it("accepts a puzzle with its goal words stored", () => {
    expect(parsePuzzle(centralWithGoalWords)).toEqual(centralWithGoalWords);
  });

  it.each([
    ["is not an object", "central"],
    ["has six letters", { ...centralPuzzle, letters: ["a", "c", "e", "l", "n", "r"] }],
    ["repeats a letter", { ...centralPuzzle, letters: ["a", "a", "e", "l", "n", "r", "t"] }],
    ["has letters out of alphabetical order", { ...centralPuzzle, letters: ["c", "a", "e", "l", "n", "r", "t"] }],
    ["has a non-string word", { ...centralPuzzle, words: [...centralPuzzle.words, 7] }],
    ["has fewer words than goal words", { ...centralPuzzle, words: centralPuzzle.words.slice(0, 6) }],
    ["has no pangram", { ...centralPuzzle, pangrams: [] }],
    ["has a pangram that is not a word", { ...centralPuzzle, pangrams: ["centrals"] }],
    ["has a pangram that doesn't use every letter", { ...centralPuzzle, pangrams: ["central", "rental"] }],
    ["has no max score", { ...centralPuzzle, maxScore: undefined }],
    ["has six goal words", { ...centralWithGoalWords, goalWords: goalWords.slice(1) }],
    ["repeats a goal word", { ...centralWithGoalWords, goalWords: [...goalWords.slice(1), "acre"] }],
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
