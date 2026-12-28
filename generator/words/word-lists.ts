import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The word lists every generator and validator needs. */
export interface WordLists {
  wordGuessAnswers: readonly string[];
  wordGuessGuesses: readonly string[];
  anagramDictionary: readonly string[];
}

/** Parses a word list file: one lowercase word per line. */
export function parseWordList(text: string): string[] {
  return text.split("\n").filter((line) => line.length > 0);
}

const wordsDir = join(import.meta.dirname, "..", "..", "data", "words");

/** Reads the committed word lists from `data/words/` (Node only). */
export function loadWordLists(): WordLists {
  return {
    wordGuessAnswers: readWordList("word-guess-answers.txt"),
    wordGuessGuesses: readWordList("word-guess-guesses.txt"),
    anagramDictionary: readWordList("anagram-dictionary.txt"),
  };
}

function readWordList(fileName: string): string[] {
  return parseWordList(readFileSync(join(wordsDir, fileName), "utf8"));
}
