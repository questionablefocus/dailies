import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram, totalScore } from "../../games/anagram/scoring";
import { gameBySlug } from "../../games/catalog";
import type { DataFiles } from "../data-files";
import { binarySearch } from "../sorted";

/**
 * Every playable Wordsmith puzzle, worked out from the dictionary ahead of time (`pnpm puzzles:build-pool`, see
 * `build-pool.ts`), so publishing a puzzle is a pick from the pool rather than a search of the dictionary. This module
 * is what the Worker needs: reading the pool, never building it.
 */
export interface AnagramPool {
  /** Every letter set in the pool, as sorted letter strings such as "acelnrt", in alphabetical order. */
  letterSets: readonly string[];
  /** The pool's puzzle for a letter set, or undefined if the letter set isn't in the pool. */
  puzzleFor(letterSet: string): Promise<AnagramPuzzle | undefined>;
  /** Words never chosen as goal words, though they still score (`chooseGoalWords`). */
  neverGoalWords: ReadonlySet<string>;
  /** The British spellings of American spellings, where a pool puzzle lists both (`chooseGoalWords`). */
  britishSpellings: ReadonlyMap<string, readonly string[]>;
}

/**
 * The pool's files: an index of its letter sets, one per line, and its puzzles in shards of `POOL_SHARD_SIZE`, each
 * line a letter set then its words, separated by spaces. A publishing run loads the index and only the shards it
 * picks from, so it never compiles the whole pool. A puzzle's bonus words follow its words after a `|`. One more file,
 * read with the index, lists the words never chosen as goal words, one per line, and another the American and British
 * spellings of a word that a puzzle lists both of, "american british" a line.
 */
export interface AnagramPoolFiles {
  letterSets: string;
  shards: string[];
  neverGoalWords: string;
  britishSpellings: string;
}

export const POOL_SHARD_SIZE = 128;

/** The pool's directory under `data/`. */
export const ANAGRAM_POOL_PATH = "words/anagram-pool";

/** The index file's name in the pool's directory. */
export const POOL_LETTER_SETS_FILE = "letter-sets.txt";

/** The file of words never chosen as goal words, in the pool's directory. */
export const POOL_NEVER_GOAL_WORDS_FILE = "never-goal-words.txt";

/** The file of American and British spellings of one word, in the pool's directory. */
export const POOL_BRITISH_SPELLINGS_FILE = "british-spellings.txt";

/** An American spelling and its British spelling, both in the dictionary. */
export interface SpellingPair {
  american: string;
  british: string;
}

/** A shard's file name in the pool's directory, such as "shard-03.txt". */
export function poolShardFile(shard: number): string {
  return `shard-${String(shard).padStart(2, "0")}.txt`;
}

const BONUS_WORDS_SEPARATOR = "|";

export function formatAnagramPool(
  puzzles: readonly AnagramPuzzle[],
  neverGoalWords: readonly string[],
  britishSpellings: readonly SpellingPair[],
): AnagramPoolFiles {
  const lines = puzzles.map((puzzle) =>
    [puzzle.letters.join(""), ...puzzle.words, BONUS_WORDS_SEPARATOR, ...puzzle.bonusWords].join(" ").concat("\n"),
  );
  return {
    letterSets: puzzles.map((puzzle) => `${puzzle.letters.join("")}\n`).join(""),
    shards: Array.from({ length: Math.ceil(lines.length / POOL_SHARD_SIZE) }, (_, shard) =>
      lines.slice(shard * POOL_SHARD_SIZE, (shard + 1) * POOL_SHARD_SIZE).join(""),
    ),
    neverGoalWords: neverGoalWords.map((word) => `${word}\n`).join(""),
    britishSpellings: britishSpellings.map(({ american, british }) => `${american} ${british}\n`).join(""),
  };
}

/**
 * Reads the pool from its sorted letter-set index and its words never chosen as goal words, loading and splitting each
 * shard once on first lookup.
 */
export async function readAnagramPool(files: DataFiles): Promise<AnagramPool> {
  const [letterSetsFile, neverGoalWordsFile, britishSpellingsFile] = await Promise.all([
    files.read(`${ANAGRAM_POOL_PATH}/${POOL_LETTER_SETS_FILE}`),
    files.read(`${ANAGRAM_POOL_PATH}/${POOL_NEVER_GOAL_WORDS_FILE}`),
    files.read(`${ANAGRAM_POOL_PATH}/${POOL_BRITISH_SPELLINGS_FILE}`),
  ]);
  const loadShard = (shard: number) => files.read(`${ANAGRAM_POOL_PATH}/${poolShardFile(shard)}`);
  const letterSets = letterSetsFile.split("\n").filter((line) => line.length > 0);
  const shards = new Map<number, Promise<string[]>>();

  function shardHolding(position: number): Promise<string[]> {
    const shard = Math.floor(position / POOL_SHARD_SIZE);
    let loaded = shards.get(shard);
    if (!loaded) {
      loaded = loadShard(shard)
        .then((text) => text.split("\n"))
        .catch((error: unknown) => {
          shards.delete(shard);
          throw error;
        });
      shards.set(shard, loaded);
    }
    return loaded;
  }

  return {
    letterSets,
    neverGoalWords: new Set(neverGoalWordsFile.split("\n").filter((line) => line.length > 0)),
    britishSpellings: readBritishSpellings(britishSpellingsFile),
    async puzzleFor(letterSet) {
      const position = binarySearch(letterSets, letterSet);
      if (position === -1) return undefined;
      const line = (await shardHolding(position))[position % POOL_SHARD_SIZE];
      if (!line?.startsWith(`${letterSet} `)) {
        throw new Error(`The ${gameBySlug.anagram.name} pool's shard doesn't match its index at "${letterSet}"`);
      }
      const words = line.split(" ").slice(1);
      const separator = words.indexOf(BONUS_WORDS_SEPARATOR);
      if (separator === -1) {
        throw new Error(`The ${gameBySlug.anagram.name} pool's line for "${letterSet}" has no bonus words separator`);
      }
      return puzzleFromWords(letterSet, words.slice(0, separator), words.slice(separator + 1));
    },
  };
}

export function puzzleFromWords(letterSet: string, words: string[], bonusWords: string[]): AnagramPuzzle {
  return { letters: [...letterSet], words, pangrams: words.filter(isPangram), maxScore: totalScore(words), bonusWords };
}

/** American spellings to their British spellings, from the pool's "american british" lines. */
function readBritishSpellings(text: string): Map<string, string[]> {
  const britishSpellings = new Map<string, string[]>();
  for (const line of text.split("\n").filter((pairLine) => pairLine.length > 0)) {
    const [american = "", british = ""] = line.split(" ");
    britishSpellings.set(american, [...(britishSpellings.get(american) ?? []), british]);
  }
  return britishSpellings;
}
