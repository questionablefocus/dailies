import { describe, expect, it } from "vitest";

import { parsePuzzle } from "./puzzle";
import { centralPuzzle } from "./test-puzzles";

describe("parsing a Wordsmith puzzle definition", () => {
  it("accepts a well-formed puzzle", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(centralPuzzle)))).toEqual(centralPuzzle);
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
  ])("rejects a definition that %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });
});
