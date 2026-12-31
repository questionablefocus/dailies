import { describe, expect, it } from "vitest";

import excludedWordsText from "../data/words/excluded.txt?raw";
import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";
import { parseWordList } from "../generator/words/word-lists";
import { isValidWordGuess } from "./word-lists";

describe("checking a Guesswork guess against the bundled guess list", () => {
  it("accepts every word in the list, from the first to the last", () => {
    const wordGuessGuesses = parseWordList(wordGuessGuessesText);
    expect(wordGuessGuesses.length).toBeGreaterThan(10_000);
    expect(wordGuessGuesses.filter((word) => !isValidWordGuess(word))).toEqual([]);
  });

  it("rejects words that aren't in the list", () => {
    const notInList = ["aaaaa", "xyzzy", "zzzzz", "", "slat", "slates", "SLATE"];
    expect(notInList.filter((word) => isValidWordGuess(word))).toEqual([]);
  });

  it("rejects every excluded five-letter word, such as the slurs taken out of the list", () => {
    const excludedFiveLetterWords = parseWordList(excludedWordsText).filter((line) => /^[a-z]{5}$/.test(line));
    expect(excludedFiveLetterWords.length).toBeGreaterThan(50);
    expect(excludedFiveLetterWords.filter((word) => isValidWordGuess(word))).toEqual([]);
  });
});
