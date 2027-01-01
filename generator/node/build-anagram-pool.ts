/**
 * Rebuilds the Wordsmith puzzle pool (`data/words/anagram-pool/`) from the word lists: every 7-letter set that spells
 * a pangram and makes a playable puzzle, with its words and its bonus words, and the words never chosen as goal words.
 * Run with `pnpm puzzles:build-pool` after the word lists or `excluded-answers.txt` change; a test fails until the
 * committed pool matches them.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { gameBySlug } from "../../games/catalog";
import { findNeverGoalWords, findPlayablePuzzles, findSpellingPairsInPuzzles } from "../anagram/build-pool";
import {
  formatAnagramPool,
  POOL_BRITISH_SPELLINGS_FILE,
  POOL_LETTER_SETS_FILE,
  POOL_NEVER_GOAL_WORDS_FILE,
  poolShardFile,
} from "../anagram/pool";
import {
  ANAGRAM_POOL_DIR,
  loadAmericanOnlySpellings,
  loadAnagramWordSources,
  loadExcludedAnswers,
  loadSpellingPairs,
} from "./load-word-lists";

const wordSources = loadAnagramWordSources();
const puzzles = findPlayablePuzzles(wordSources);
const files = formatAnagramPool(
  puzzles,
  findNeverGoalWords(loadExcludedAnswers(), loadAmericanOnlySpellings(), wordSources.dictionary),
  findSpellingPairsInPuzzles(puzzles, loadSpellingPairs()),
);
rmSync(ANAGRAM_POOL_DIR, { recursive: true, force: true });
mkdirSync(ANAGRAM_POOL_DIR);
writeFileSync(join(ANAGRAM_POOL_DIR, POOL_LETTER_SETS_FILE), files.letterSets);
files.shards.forEach((shard, index) => writeFileSync(join(ANAGRAM_POOL_DIR, poolShardFile(index)), shard));
writeFileSync(join(ANAGRAM_POOL_DIR, POOL_NEVER_GOAL_WORDS_FILE), files.neverGoalWords);
writeFileSync(join(ANAGRAM_POOL_DIR, POOL_BRITISH_SPELLINGS_FILE), files.britishSpellings);
console.log(
  `Wrote ${puzzles.length} ${gameBySlug.anagram.name} puzzles in ${files.shards.length} shards, and ` +
    `${POOL_NEVER_GOAL_WORDS_FILE} and ${POOL_BRITISH_SPELLINGS_FILE}, to data/words/anagram-pool/`,
);
