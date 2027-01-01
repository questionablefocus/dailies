import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { AnagramWordSources } from "../anagram/build-pool";
import { createAnagramDictionary } from "../anagram/dictionary";
import { ANAGRAM_POOL_PATH, type SpellingPair } from "../anagram/pool";
import { parseWordList, type WordLists } from "../words/word-lists";
import { dataFilePath } from "./disk-data-files";

const wordsDir = dataFilePath("words");

/** The Wordsmith puzzle pool's directory, built from the dictionary by `pnpm puzzles:build-pool`. */
export const ANAGRAM_POOL_DIR = dataFilePath(ANAGRAM_POOL_PATH);

/** The pairs of American and British spellings both in the Wordsmith dictionary, "american british" a line. */
export const ANAGRAM_SPELLING_PAIRS_FILE = "anagram-spelling-pairs.txt";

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

/**
 * The words never the day's Guesswork word (`excluded-answers.txt`): each line trimmed, keeping only lowercase words,
 * so comments and stray spaces are dropped. The Guesswork word-list build, the Wordsmith pool build and the tests all
 * read it here, so they can never read it differently.
 */
export function loadExcludedAnswers(): string[] {
  return readFileSync(join(wordsDir, "excluded-answers.txt"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[a-z]+$/.test(line));
}

/** The American and British spellings both in the Wordsmith dictionary (`anagram-spelling-pairs.txt`). */
export function loadSpellingPairs(): SpellingPair[] {
  return readFileSync(join(wordsDir, ANAGRAM_SPELLING_PAIRS_FILE), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => {
      const [american = "", british = ""] = line.split(" ");
      return { american, british };
    });
}

/** The Wordsmith pool's word sources, indexed from the committed word lists. */
export function loadAnagramWordSources(): AnagramWordSources {
  const { anagramDictionary, anagramBonusWords } = loadWordLists();
  return {
    dictionary: createAnagramDictionary(anagramDictionary),
    bonusWords: createAnagramDictionary(anagramBonusWords),
  };
}
