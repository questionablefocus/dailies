import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";
import { WORD_LENGTH } from "../games/word-guess/puzzle";
import { type AnagramPool, poolShardFile, readAnagramPool } from "../generator/anagram/pool";
import type { PuzzleSources } from "../generator/puzzles";
import { parseWordList } from "../generator/words/word-lists";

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

/** Each Wordsmith pool shard is its own module, imported only when a puzzle in it is picked or checked. */
const anagramPoolShards = import.meta.glob<string>("../data/words/anagram-pool/shard-*.txt", {
  query: "?raw",
  import: "default",
});

function loadAnagramPoolShard(shard: number): Promise<string> {
  const load = anagramPoolShards[`../data/words/anagram-pool/${poolShardFile(shard)}`];
  if (!load) return Promise.reject(new Error(`The Wordsmith pool has no shard ${shard}`));
  return load();
}

async function loadAnagramPool(): Promise<AnagramPool> {
  const { default: letterSets } = await import("../data/words/anagram-pool/letter-sets.txt?raw");
  return readAnagramPool(letterSets, loadAnagramPoolShard);
}

let puzzleSources: Promise<PuzzleSources> | undefined;

/**
 * What the generators pick puzzles from, bundled into the Worker from `data/words/`. Imported on first use, so only a
 * publishing run that has puzzles to make loads the Guesswork answers and the Wordsmith pool's index.
 */
export function loadPuzzleSources(): Promise<PuzzleSources> {
  puzzleSources ??= Promise.all([import("../data/words/word-guess-answers.txt?raw"), loadAnagramPool()]).then(
    ([answers, anagramPool]) => ({ wordGuessAnswers: parseWordList(answers.default), anagramPool }),
  );
  return puzzleSources;
}
