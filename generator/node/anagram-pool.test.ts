import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { type AnagramDictionary, createAnagramDictionary } from "../anagram/dictionary";
import {
  type AnagramPool,
  findPlayablePuzzles,
  formatAnagramPool,
  POOL_LETTER_SETS_FILE,
  poolShardFile,
} from "../anagram/pool";
import { validateAnagramPuzzle } from "../anagram/validate";
import { ANAGRAM_POOL_DIR, loadPuzzleSources, loadWordLists } from "./load-word-lists";

let dictionary: AnagramDictionary;
let pool: AnagramPool;

beforeAll(() => {
  dictionary = createAnagramDictionary(loadWordLists().anagramDictionary);
  pool = loadPuzzleSources().anagramPool;
});

async function poolPuzzles(): Promise<AnagramPuzzle[]> {
  const puzzles = await Promise.all(pool.letterSets.map((letterSet) => pool.puzzleFor(letterSet)));
  return puzzles.flatMap((puzzle) => puzzle ?? []);
}

function committedPoolFile(fileName: string): string {
  return readFileSync(join(ANAGRAM_POOL_DIR, fileName), "utf8");
}

describe("the Wordsmith puzzle pool", () => {
  it("is every playable puzzle the dictionary makes, so a word-list change needs `pnpm puzzles:build-pool`", () => {
    const expected = formatAnagramPool(findPlayablePuzzles(dictionary));
    const expectedFiles = [POOL_LETTER_SETS_FILE, ...expected.shards.map((_, shard) => poolShardFile(shard))];

    expect(readdirSync(ANAGRAM_POOL_DIR).toSorted()).toEqual(expectedFiles.toSorted());
    expect(committedPoolFile(POOL_LETTER_SETS_FILE) === expected.letterSets).toBe(true);
    const staleShards = expected.shards.flatMap((shard, index) =>
      committedPoolFile(poolShardFile(index)) === shard ? [] : [poolShardFile(index)],
    );
    expect(staleShards).toEqual([]);
  });

  it("holds only puzzles with exactly the dictionary words their letters make, a pangram and a playable size", async () => {
    const puzzles = await poolPuzzles();
    expect(puzzles).toHaveLength(pool.letterSets.length);
    const problems = puzzles.flatMap((puzzle) =>
      validateAnagramPuzzle(puzzle, { dictionary, usedLetterSets: new Set() }).map(
        (problem) => `${puzzle.letters.join("")}: ${problem}`,
      ),
    );
    expect(problems).toEqual([]);
  });

  it("has years of daily puzzles", () => {
    expect(pool.letterSets.length).toBeGreaterThan(5 * 365);
  });
});

function validate(definition: unknown, earlier: AnagramPuzzle[] = []): string[] {
  const usedLetterSets = new Set(earlier.map((earlierPuzzle) => earlierPuzzle.letters.join("")));
  return validateAnagramPuzzle(definition, { dictionary, usedLetterSets });
}

describe("validating a Wordsmith puzzle against the dictionary", () => {
  let puzzle: AnagramPuzzle;
  const withWord = (word: string) => {
    const words = [...puzzle.words, word];
    words.sort();
    return { ...puzzle, words };
  };

  beforeAll(async () => {
    puzzle = (await pool.puzzleFor(pool.letterSets[0]!))!;
  });

  it("accepts a puzzle from the pool", () => {
    expect(validate(puzzle)).toEqual([]);
  });

  it("catches a word missing from the word list", () => {
    const [missingWord = "", ...words] = puzzle.words;
    const problems = validate({ ...puzzle, words, maxScore: puzzle.maxScore - 1 });
    expect(problems).toContainEqual(`1 word missing from the word list: ${missingWord}`);
  });

  it("catches a word that isn't in the dictionary", () => {
    const fakeWord = puzzle.letters.slice(0, 4).join("").repeat(2);
    expect(validate(withWord(fakeWord))).toContainEqual(`1 word not in the dictionary: ${fakeWord}`);
  });

  it("catches a word that uses letters outside the puzzle", () => {
    const outsideLetter = "abcdefghijklmnopqrstuvwxyz".split("").find((letter) => !puzzle.letters.includes(letter));
    const word = `${outsideLetter}${puzzle.letters.slice(0, 3).join("")}`;
    expect(validate(withWord(word))).toContainEqual(`1 word using letters outside the puzzle: ${word}`);
  });

  it("catches a word shorter than four letters", () => {
    const word = puzzle.letters.slice(0, 3).join("");
    expect(validate(withWord(word))).toContainEqual(`1 word shorter than 4 letters: ${word}`);
  });

  it("catches a puzzle with no pangram", () => {
    const words = puzzle.words.filter((word) => !puzzle.pangrams.includes(word));
    expect(validate({ ...puzzle, words, pangrams: [] })).toContain("has no pangram");
  });

  it("catches a pangram list that doesn't match the words", () => {
    expect(validate({ ...puzzle, pangrams: [] })).toContainEqual(
      `pangrams must be exactly ${puzzle.pangrams.join(", ")}`,
    );
  });

  it("catches a wrong max score", () => {
    expect(validate({ ...puzzle, maxScore: puzzle.maxScore + 1 })).toEqual([
      `maxScore must be ${puzzle.maxScore}, got ${puzzle.maxScore + 1}`,
    ]);
  });

  it("catches bad letters", () => {
    expect(validate({ ...puzzle, letters: puzzle.letters.map((letter) => letter.toUpperCase()) })).toContain(
      "letters must be single lowercase letters a–z",
    );
  });

  it("catches a letter set that has been used before", () => {
    expect(validate(puzzle, [puzzle])).toEqual([`letters "${puzzle.letters.join("")}" have been used before`]);
  });

  it("catches a puzzle with too few words to be playable", () => {
    expect(validate({ ...puzzle, words: puzzle.words.slice(0, 5) })).toContain("has 5 words, outside 20–80");
  });
});
