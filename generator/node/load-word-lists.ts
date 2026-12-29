import { readFileSync } from "node:fs";
import { join } from "node:path";

import { POOL_LETTER_SETS_FILE, poolShardFile, readAnagramPool } from "../anagram/pool";
import type { PuzzleSources } from "../puzzles";
import { parseWordList, type WordLists } from "../words/word-lists";

const wordsDir = join(import.meta.dirname, "..", "..", "data", "words");

/** The Wordsmith puzzle pool's directory, built from the dictionary by `pnpm puzzles:build-pool`. */
export const ANAGRAM_POOL_DIR = join(wordsDir, "anagram-pool");

/** Reads the committed word lists from `data/words/`. */
export function loadWordLists(): WordLists {
  return {
    wordGuessAnswers: readWordList("word-guess-answers.txt"),
    wordGuessGuesses: readWordList("word-guess-guesses.txt"),
    anagramDictionary: readWordList("anagram-dictionary.txt"),
  };
}

/** Reads what the generators pick puzzles from: the committed Guesswork answers and Wordsmith pool. */
export function loadPuzzleSources(): PuzzleSources {
  return {
    wordGuessAnswers: readWordList("word-guess-answers.txt"),
    anagramPool: readAnagramPool(readPoolFile(POOL_LETTER_SETS_FILE), async (shard) =>
      readPoolFile(poolShardFile(shard)),
    ),
  };
}

function readPoolFile(fileName: string): string {
  return readFileSync(join(ANAGRAM_POOL_DIR, fileName), "utf8");
}

function readWordList(fileName: string): string[] {
  return parseWordList(readFileSync(join(wordsDir, fileName), "utf8"));
}
