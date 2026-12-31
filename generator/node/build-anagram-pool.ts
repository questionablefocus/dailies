/**
 * Rebuilds the Wordsmith puzzle pool (`data/words/anagram-pool/`) from the dictionary: every 7-letter set that spells
 * a pangram and makes a playable puzzle, with its words. Run with `pnpm puzzles:build-pool` after the word lists
 * change; a test fails until the committed pool matches the dictionary.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { gameBySlug } from "../../games/catalog";
import { findPlayablePuzzles } from "../anagram/build-pool";
import { createAnagramDictionary } from "../anagram/dictionary";
import { formatAnagramPool, POOL_LETTER_SETS_FILE, poolShardFile } from "../anagram/pool";
import { ANAGRAM_POOL_DIR, loadWordLists } from "./load-word-lists";

const puzzles = findPlayablePuzzles(createAnagramDictionary(loadWordLists().anagramDictionary));
const files = formatAnagramPool(puzzles);
rmSync(ANAGRAM_POOL_DIR, { recursive: true, force: true });
mkdirSync(ANAGRAM_POOL_DIR);
writeFileSync(join(ANAGRAM_POOL_DIR, POOL_LETTER_SETS_FILE), files.letterSets);
files.shards.forEach((shard, index) => writeFileSync(join(ANAGRAM_POOL_DIR, poolShardFile(index)), shard));
console.log(
  `Wrote ${puzzles.length} ${gameBySlug.anagram.name} puzzles in ${files.shards.length} shards to data/words/anagram-pool/`,
);
