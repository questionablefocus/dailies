import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseWordList, type WordLists } from "../words/word-lists";

const wordsDir = join(import.meta.dirname, "..", "..", "data", "words");

/** Reads the committed word lists from `data/words/`. */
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
