import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isSortedAndUnique } from "../sorted";
import { parseWordList } from "../words/word-lists";
import { ANAGRAM_POOL_DIR, loadWordLists } from "./load-word-lists";

const wordsDir = join(import.meta.dirname, "..", "..", "data", "words");
const { wordGuessAnswers, wordGuessGuesses, anagramDictionary } = loadWordLists();
const readExclusions = (fileName: string) =>
  parseWordList(readFileSync(join(wordsDir, fileName), "utf8")).filter((line) => !line.startsWith("#"));
const excluded = readExclusions("excluded.txt");

describe("word lists", () => {
  it("has a couple of thousand sorted, unique five-letter Guesswork answers", () => {
    expect(wordGuessAnswers.length).toBeGreaterThanOrEqual(2000);
    expect(wordGuessAnswers.length).toBeLessThanOrEqual(2500);
    expect(wordGuessAnswers.every((word) => /^[a-z]{5}$/.test(word))).toBe(true);
    expect(isSortedAndUnique(wordGuessAnswers)).toBe(true);
  });

  it("accepts every Guesswork answer as a guess, among many more words", () => {
    const guesses = new Set(wordGuessGuesses);
    expect(wordGuessAnswers.filter((answer) => !guesses.has(answer))).toEqual([]);
    expect(wordGuessGuesses.length).toBeGreaterThanOrEqual(10_000);
    expect(wordGuessGuesses.every((word) => /^[a-z]{5}$/.test(word))).toBe(true);
  });

  it("sorts the Guesswork guesses, one per line, so the Worker can binary-search the list without parsing it", () => {
    const sorted = [...new Set(wordGuessGuesses)];
    sorted.sort();
    expect(wordGuessGuesses).toEqual(sorted);
    expect(readFileSync(join(wordsDir, "word-guess-guesses.txt"), "utf8")).toBe(`${wordGuessGuesses.join("\n")}\n`);
  });

  it("has a Wordsmith dictionary of lowercase words with four or more letters", () => {
    expect(anagramDictionary.every((word) => /^[a-z]{4,}$/.test(word))).toBe(true);
  });

  it("leaves out excluded words", () => {
    const allWords = new Set([...wordGuessAnswers, ...wordGuessGuesses, ...anagramDictionary]);
    expect(excluded.filter((word) => allWords.has(word))).toEqual([]);
  });

  it("keeps words fit to guess but not to show every player out of the Guesswork answers, still accepting them as guesses", () => {
    const answers = new Set(wordGuessAnswers);
    const guesses = new Set(wordGuessGuesses);
    const excludedAnswers = readExclusions("excluded-answers.txt");
    expect(excludedAnswers.length).toBeGreaterThan(0);
    expect(excludedAnswers.filter((word) => answers.has(word))).toEqual([]);
    expect(excludedAnswers.filter((word) => !guesses.has(word))).toEqual([]);
  });

  it("is small enough to bundle into the Worker", () => {
    const listFiles = ["word-guess-answers.txt", "word-guess-guesses.txt"].map((file) => join(wordsDir, file));
    const poolFiles = readdirSync(ANAGRAM_POOL_DIR).map((file) => join(ANAGRAM_POOL_DIR, file));
    const totalBytes = [...listFiles, ...poolFiles].reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalBytes).toBeLessThan(1_500_000);
  });
});
