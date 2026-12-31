import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { AnagramWordSources } from "../anagram/build-pool";
import { createAnagramDictionary } from "../anagram/dictionary";
import { ANAGRAM_POOL_PATH } from "../anagram/pool";
import { parseWordList, type WordLists } from "../words/word-lists";
import { dataFilePath } from "./disk-data-files";

const wordsDir = dataFilePath("words");

/** The Wordsmith puzzle pool's directory, built from the dictionary by `pnpm puzzles:build-pool`. */
export const ANAGRAM_POOL_DIR = dataFilePath(ANAGRAM_POOL_PATH);

/** Reads the committed word lists from `data/words/`. */
export function loadWordLists(): WordLists {
  return {
    wordGuessAnswers: readWordList("word-guess-answers.txt"),
    wordGuessGuesses: readWordList("word-guess-guesses.txt"),
    anagramDictionary: readWordList("anagram-dictionary.txt"),
    anagramBonusWords: readWordList("anagram-bonus-words.txt"),
  };
}

function readWordList(fileName: string): string[] {
  return parseWordList(readFileSync(join(wordsDir, fileName), "utf8"));
}

/** The words never the day's Guesswork word (`excluded-answers.txt`), without its comment lines. */
export function loadNeverTheDaysWord(): string[] {
  return readWordList("excluded-answers.txt").filter((line) => !line.startsWith("#"));
}

/** The Wordsmith pool's word sources, indexed from the committed word lists. */
export function loadAnagramWordSources(): AnagramWordSources {
  const { anagramDictionary, anagramBonusWords } = loadWordLists();
  return {
    dictionary: createAnagramDictionary(anagramDictionary),
    bonusWords: createAnagramDictionary(anagramBonusWords),
  };
}
