import { describe, expect, it } from "vitest";

import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";
import { parseWordList } from "../generator/words/word-lists";
import { isValidWordGuess } from "./word-lists";

describe("checking a Guesswork guess against the bundled guess list", () => {
  it("accepts every word in the list, from the first to the last", () => {
    const wordGuessGuesses = parseWordList(wordGuessGuessesText);
    expect(wordGuessGuesses.length).toBeGreaterThan(10_000);
    expect(wordGuessGuesses.filter((word) => !isValidWordGuess(word))).toEqual([]);
  });

  it("accepts British and American spellings alike", () => {
    const spellings = [
      "metre",
      "meter",
      "fibre",
      "fiber",
      "litre",
      "liter",
      "sabre",
      "ochre",
      "mould",
      "odour",
      "color",
    ];
    expect(spellings.filter((word) => !isValidWordGuess(word))).toEqual([]);
  });

  it("rejects words that aren't in the list", () => {
    const notInList = ["aaaaa", "xyzzy", "zzzzz", "", "slat", "slates", "SLATE"];
    expect(notInList.filter((word) => isValidWordGuess(word))).toEqual([]);
  });
});
