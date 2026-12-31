import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { MAX_BONUS_WORDS } from "../../games/anagram/progress";
import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { type AnagramWordSources, findPlayablePuzzles, findPoolPuzzleProblems } from "../anagram/build-pool";
import {
  ANAGRAM_POOL_PATH,
  type AnagramPool,
  formatAnagramPool,
  POOL_LETTER_SETS_FILE,
  poolShardFile,
  readAnagramPool,
} from "../anagram/pool";
import { diskDataFiles } from "./disk-data-files";
import { ANAGRAM_POOL_DIR, loadAnagramWordSources } from "./load-word-lists";

let wordSources: AnagramWordSources;
let pool: AnagramPool;
let expectedPuzzles: AnagramPuzzle[];

beforeAll(async () => {
  wordSources = loadAnagramWordSources();
  expectedPuzzles = findPlayablePuzzles(wordSources);
  pool = await readAnagramPool(diskDataFiles);
});

function committedPoolFile(fileName: string): string {
  return readFileSync(join(ANAGRAM_POOL_DIR, fileName), "utf8");
}

describe("the Wordsmith puzzle pool", () => {
  it("is every playable puzzle the dictionary makes, so a word-list change needs `pnpm puzzles:build-pool`", () => {
    const expected = formatAnagramPool(expectedPuzzles);
    const expectedFiles = [POOL_LETTER_SETS_FILE, ...expected.shards.map((_, shard) => poolShardFile(shard))];

    expect(readdirSync(ANAGRAM_POOL_DIR).toSorted()).toEqual(expectedFiles.toSorted());
    // Compared as booleans and file names: a diff of the whole 650 KB pool would drown the test output.
    expect(committedPoolFile(POOL_LETTER_SETS_FILE) === expected.letterSets).toBe(true);
    const staleShards = expected.shards.flatMap((shard, index) =>
      committedPoolFile(poolShardFile(index)) === shard ? [] : [poolShardFile(index)],
    );
    expect(staleShards).toEqual([]);
  });

  it("round-trips every puzzle cleanly through readAnagramPool", async () => {
    const loaded = await Promise.all(pool.letterSets.map((letterSet) => pool.puzzleFor(letterSet)));
    expect(loaded).toHaveLength(expectedPuzzles.length);
    expect(loaded).toEqual(expectedPuzzles);
  });

  it("has years of daily puzzles", () => {
    expect(pool.letterSets.length).toBeGreaterThan(5 * 365);
  });

  it("gives no puzzle more bonus words than progress can hold", () => {
    const overTheCap = expectedPuzzles.filter((puzzle) => puzzle.bonusWords.length > MAX_BONUS_WORDS);
    expect(overTheCap.map((puzzle) => puzzle.letters.join(""))).toEqual([]);
  });

  it("clears a failed shard load so a later lookup can retry", async () => {
    let shardReads = 0;
    const flakyPool = await readAnagramPool({
      read: async (path) => {
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_LETTER_SETS_FILE}`) return "abcdefg\n";
        shardReads += 1;
        if (shardReads === 1) throw new Error("transient shard error");
        return "abcdefg abcd abcdefg | abcde\n";
      },
    });

    await expect(flakyPool.puzzleFor("abcdefg")).rejects.toThrow("transient shard error");
    await expect(flakyPool.puzzleFor("abcdefg")).resolves.toMatchObject({ letters: [..."abcdefg"] });
    expect(shardReads).toBe(2);
  });

  it("refuses a line without bonus words, rather than publish its puzzle without them", async () => {
    const halfRebuiltPool = await readAnagramPool({
      read: async (path) =>
        path === `${ANAGRAM_POOL_PATH}/${POOL_LETTER_SETS_FILE}` ? "abcdefg\n" : "abcdefg abcd abcdefg\n",
    });

    await expect(halfRebuiltPool.puzzleFor("abcdefg")).rejects.toThrow("has no bonus words separator");
  });
});

function validate(puzzle: AnagramPuzzle): string[] {
  return findPoolPuzzleProblems(puzzle, wordSources);
}

describe("checking a pool puzzle against the dictionary", () => {
  let puzzle: AnagramPuzzle;
  const withWord = (word: string) => {
    const words = [...puzzle.words, word];
    words.sort();
    return { ...puzzle, words };
  };

  beforeAll(async () => {
    puzzle = (await pool.puzzleFor(pool.letterSets[0]!))!;
  });

  it("finds nothing wrong with a puzzle from the pool", () => {
    expect(validate(puzzle)).toEqual([]);
  });

  it("catches a word missing from the word list", () => {
    const [missingWord = "", ...words] = puzzle.words;
    const problems = validate({ ...puzzle, words, maxScore: puzzle.maxScore - 1 });
    expect(problems).toContainEqual(expect.stringContaining(`missing from the word list: ${missingWord}`));
  });

  it("catches a word that isn't in the dictionary", () => {
    const fakeWord = puzzle.letters.slice(0, 4).join("").repeat(2);
    expect(validate(withWord(fakeWord))).toContainEqual(expect.stringContaining(`not in the dictionary: ${fakeWord}`));
  });

  it("catches a word that uses letters outside the puzzle", () => {
    const outsideLetter = "abcdefghijklmnopqrstuvwxyz".split("").find((letter) => !puzzle.letters.includes(letter));
    const word = `${outsideLetter}${puzzle.letters.slice(0, 3).join("")}`;
    expect(validate(withWord(word))).toContainEqual(expect.stringContaining(`letters outside the puzzle: ${word}`));
  });

  it("catches a word shorter than four letters", () => {
    const word = puzzle.letters.slice(0, 3).join("");
    expect(validate(withWord(word))).toContainEqual(expect.stringContaining(`shorter than 4 letters: ${word}`));
  });

  it("catches a puzzle with no pangram", () => {
    const words = puzzle.words.filter((word) => !puzzle.pangrams.includes(word));
    expect(validate({ ...puzzle, words, pangrams: [] })).toContainEqual(expect.stringMatching(/no pangram/));
  });

  it("catches a puzzle with too few words to be playable", () => {
    expect(validate({ ...puzzle, words: puzzle.words.slice(0, 5) })).toContainEqual(expect.stringMatching(/5 words/));
  });

  it("catches a bonus word missing, or one that isn't a bonus word the letters make", () => {
    const [missingWord = "", ...bonusWords] = puzzle.bonusWords;
    const scoringWord = puzzle.words[0]!;

    expect(validate({ ...puzzle, bonusWords })).toContainEqual(
      expect.stringContaining(`missing from the bonus words: ${missingWord}`),
    );
    expect(validate({ ...puzzle, bonusWords: [...bonusWords, missingWord, scoringWord].toSorted() })).toContainEqual(
      expect.stringContaining(`aren't bonus words the letters make: ${scoringWord}`),
    );
  });
});
