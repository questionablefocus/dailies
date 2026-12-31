import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";
import { WORD_LENGTH } from "../games/word-guess/puzzle";
import type { DataFiles } from "../generator/data-files";

/** Each line of the guess list is one five-letter word and its newline. */
const GUESS_LINE_LENGTH = WORD_LENGTH + 1;

/**
 * Whether a word is in the Guesswork valid-guess list. Binary-searches the bundled list's text, which is sorted with
 * one five-letter word per line, so no request ever spends CPU time parsing the list.
 */
export function isValidWordGuess(word: string): boolean {
  let low = 0;
  let high = wordGuessGuessesText.length / GUESS_LINE_LENGTH - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const listed = wordGuessGuessesText.slice(middle * GUESS_LINE_LENGTH, middle * GUESS_LINE_LENGTH + WORD_LENGTH);
    if (listed === word) return true;
    if (listed < word) low = middle + 1;
    else high = middle - 1;
  }
  return false;
}

/**
 * Every data file a puzzle maker may read, each its own module imported the first time it's read. Keys are relative to
 * `data/`, such as "./words/word-guess-answers.txt". Left out: the files only used to build the word lists and the
 * Wordsmith pool, and the guess list, which is imported above.
 */
const dataFiles = import.meta.glob<string>(
  [
    "./**/*.txt",
    "!./words/anagram-dictionary.txt",
    "!./words/allowed.txt",
    "!./words/excluded.txt",
    "!./words/excluded-answers.txt",
    "!./words/word-guess-guesses.txt",
  ],
  { base: "../data", query: "?raw", import: "default" },
);

/** The data files bundled into the Worker, read by their path under `data/`. */
export const bundledDataFiles: DataFiles = {
  read(path) {
    const load = dataFiles[`./${path}`];
    if (!load) return Promise.reject(new Error(`No data file ${path} is bundled into the Worker`));
    return load();
  },
};
