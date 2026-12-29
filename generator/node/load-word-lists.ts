import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ANAGRAM_POOL_PATH } from "../anagram/pool";
import type { DataFiles } from "../data-files";
import { parseWordList, type WordLists } from "../words/word-lists";

const dataDir = join(import.meta.dirname, "..", "..", "data");

/** Where a committed data file is on disk, from its path under `data/`, such as "target/pool.txt". */
export function dataFilePath(path: string): string {
  return join(dataDir, path);
}
const wordsDir = join(dataDir, "words");

/** The Wordsmith puzzle pool's directory, built from the dictionary by `pnpm puzzles:build-pool`. */
export const ANAGRAM_POOL_DIR = dataFilePath(ANAGRAM_POOL_PATH);

/** The committed data files, read from disk by their path under `data/`. */
export const diskDataFiles: DataFiles = {
  read: (path) => readFile(dataFilePath(path), "utf8"),
};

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
