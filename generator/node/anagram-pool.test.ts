import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { chooseGoalWords } from "../../games/anagram/goal-words";
import { MAX_BONUS_WORDS } from "../../games/anagram/progress";
import { type AnagramPuzzle, GOAL_WORD_COUNT, parsePuzzle } from "../../games/anagram/puzzle";
import { checkWord } from "../../games/anagram/word-check";
import {
  type AnagramWordSources,
  findNeverGoalWords,
  findPlayablePuzzles,
  findPoolPuzzleProblems,
  findSpellingPairsInPuzzles,
} from "../anagram/build-pool";
import { createWordsmithMaker } from "../anagram/maker";
import {
  ANAGRAM_POOL_PATH,
  type AnagramPool,
  formatAnagramPool,
  POOL_BRITISH_SPELLINGS_FILE,
  POOL_LETTER_SETS_FILE,
  POOL_NEVER_GOAL_WORDS_FILE,
  poolShardFile,
  readAnagramPool,
} from "../anagram/pool";
import { diskDataFiles } from "./disk-data-files";
import {
  ANAGRAM_POOL_DIR,
  loadAmericanOnlySpellings,
  loadAnagramWordSources,
  loadExcludedAnswers,
  loadSpellingPairs,
} from "./load-word-lists";

let wordSources: AnagramWordSources;
let pool: AnagramPool;
let expectedPuzzles: AnagramPuzzle[];
let expectedNeverGoalWords: string[];
/** Each expected puzzle's goal words, as the maker would choose them. */
let goalWordsOfPuzzles: string[][];

beforeAll(async () => {
  wordSources = loadAnagramWordSources();
  expectedPuzzles = findPlayablePuzzles(wordSources);
  expectedNeverGoalWords = findNeverGoalWords(
    loadExcludedAnswers(),
    loadAmericanOnlySpellings(),
    wordSources.dictionary,
  );
  pool = await readAnagramPool(diskDataFiles);
  goalWordsOfPuzzles = expectedPuzzles.map((puzzle) => chooseGoalWords(puzzle, pool));
});

function committedPoolFile(fileName: string): string {
  return readFileSync(join(ANAGRAM_POOL_DIR, fileName), "utf8");
}

describe("the Wordsmith puzzle pool", () => {
  it("is every playable puzzle the dictionary makes, with the never-goal words, so a word-list change needs `pnpm puzzles:build-pool`", () => {
    const expected = formatAnagramPool(
      expectedPuzzles,
      expectedNeverGoalWords,
      findSpellingPairsInPuzzles(expectedPuzzles, loadSpellingPairs()),
    );
    const expectedFiles = [
      POOL_LETTER_SETS_FILE,
      POOL_NEVER_GOAL_WORDS_FILE,
      POOL_BRITISH_SPELLINGS_FILE,
      ...expected.shards.map((_, shard) => poolShardFile(shard)),
    ];

    expect(readdirSync(ANAGRAM_POOL_DIR).toSorted()).toEqual(expectedFiles.toSorted());
    // Compared as booleans and file names: a diff of the whole 650 KB pool would drown the test output.
    expect(committedPoolFile(POOL_LETTER_SETS_FILE) === expected.letterSets).toBe(true);
    expect(committedPoolFile(POOL_NEVER_GOAL_WORDS_FILE)).toBe(expected.neverGoalWords);
    expect(committedPoolFile(POOL_BRITISH_SPELLINGS_FILE)).toBe(expected.britishSpellings);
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

  it("still gives every pool puzzle seven different goal words, none of them a never-goal word", () => {
    const shortOfGoalWords = goalWordsOfPuzzles.flatMap((goalWords, index) =>
      new Set(goalWords).size === GOAL_WORD_COUNT && !goalWords.some((word) => pool.neverGoalWords.has(word))
        ? []
        : [`${expectedPuzzles[index]!.letters.join("")}: ${goalWords.join(" ")}`],
    );
    expect(shortOfGoalWords).toEqual([]);
  });

  it("never takes an American spelling as a goal word while its puzzle lists a British spelling that can be one", () => {
    const pairs = loadSpellingPairs();
    const americanOverBritish = goalWordsOfPuzzles.flatMap((goalWords, index) =>
      pairs
        .filter(
          ({ american, british }) =>
            goalWords.includes(american) &&
            expectedPuzzles[index]!.words.includes(british) &&
            !pool.neverGoalWords.has(british),
        )
        .map(({ american }) => `${expectedPuzzles[index]!.letters.join("")}: ${american}`),
    );

    expect(americanOverBritish).toEqual([]);
    expect(pairs.length).toBeGreaterThan(0);
  });

  it("never takes a spelling only American English uses as a goal word, though it scores", () => {
    const americanOnly = loadAmericanOnlySpellings();
    const chosen = new Set(goalWordsOfPuzzles.flat());

    expect(americanOnly).toEqual(expect.arrayContaining(["color", "labor", "math", "analyze", "plow"]));
    expect(americanOnly.filter((word) => !pool.neverGoalWords.has(word))).toEqual([]);
    expect(americanOnly.filter((word) => chosen.has(word))).toEqual([]);
  });

  it("holds the British spelling of a word never the day's Guesswork word back too, unless it's another word", () => {
    const americanOnly = new Set(loadAmericanOnlySpellings());
    const anotherWord = new Set(["groyne", "groynes", "lustre"]);
    const britishLeftIn = loadSpellingPairs()
      .filter(({ american }) => pool.neverGoalWords.has(american) && !americanOnly.has(american))
      .filter(({ british }) => !pool.neverGoalWords.has(british))
      .map(({ british }) => british)
      .filter((british) => !anotherWord.has(british));

    expect(britishLeftIn).toEqual([]);
    expect(pool.neverGoalWords.has("faeces")).toBe(true);
  });

  it("gives most pool puzzles four 4-letter goal words, one of 5, one of 6 and one of 7, and none two of 7 or more", () => {
    const lengthsOfGoalWords = goalWordsOfPuzzles.map((goalWords) => goalWords.map((word) => word.length));
    const withTheUsualLengths = lengthsOfGoalWords.filter((lengths) => lengths.join() === "4,4,4,4,5,6,7");
    const withTwoLongWords = lengthsOfGoalWords.filter((lengths) => lengths.filter((length) => length >= 7).length > 1);

    expect(withTheUsualLengths.length / expectedPuzzles.length).toBeGreaterThan(0.85);
    expect(withTwoLongWords).toEqual([]);
  });

  it.each([
    {
      word: "nanny",
      list: "an everyday word the bonus filters no longer catch",
      check: { accepted: true, kind: "bonus" },
    },
    { word: "arctic", list: "a rescued everyday word", check: { accepted: true, kind: "bonus" } },
    { word: "salsa", list: "a promoted word", check: { accepted: true, kind: "scoring", points: 5 } },
    { word: "email", list: "an added modern word", check: { accepted: true, kind: "scoring", points: 5 } },
    {
      word: "maths",
      list: "a British spelling SCOWL files as an abbreviation",
      check: { accepted: true, kind: "scoring", points: 5 },
    },
    { word: "colour", list: "a British spelling", check: { accepted: true, kind: "scoring", points: 6 } },
    { word: "color", list: "its American spelling", check: { accepted: true, kind: "scoring", points: 5 } },
    { word: "centre", list: "a British spelling", check: { accepted: true, kind: "scoring", points: 6 } },
    {
      word: "colourful",
      list: "a British spelling ENABLE lacks",
      check: { accepted: true, kind: "scoring", points: 9 },
    },
  ])("accepts $word, $list, in the pool puzzles whose letters make it", ({ word, check }) => {
    const puzzlesMakingIt = expectedPuzzles.filter((puzzle) =>
      [...word].every((letter) => puzzle.letters.includes(letter)),
    );

    expect(puzzlesMakingIt.length).toBeGreaterThan(0);
    for (const puzzle of puzzlesMakingIt) {
      expect(checkWord(puzzle, { foundWords: [], bonusWords: [] }, word)).toMatchObject(check);
    }
  });

  it("publishes aciknpy without nappy among its goal words, as the maker picks and validates them", async () => {
    const maker = createWordsmithMaker(diskDataFiles);
    const everyOtherLetterSet = new Set(pool.letterSets.filter((letterSet) => letterSet !== "aciknpy"));

    const definition = await maker.generate("any seed", everyOtherLetterSet, "2027-02-01");

    expect(definition).toMatchObject({ letters: [..."aciknpy"] });
    expect(parsePuzzle(definition)?.words).toContain("nappy");
    expect(parsePuzzle(definition)?.goalWords).toHaveLength(GOAL_WORD_COUNT);
    expect(parsePuzzle(definition)?.goalWords).not.toContain("nappy");
    expect(await maker.validate(definition, everyOtherLetterSet, "2027-02-01")).toEqual([]);
  });

  it("clears a failed shard load so a later lookup can retry", async () => {
    let shardReads = 0;
    const flakyPool = await readAnagramPool({
      read: async (path) => {
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_LETTER_SETS_FILE}`) return "abcdefg\n";
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_NEVER_GOAL_WORDS_FILE}`) return "";
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_BRITISH_SPELLINGS_FILE}`) return "";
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
      read: async (path) => {
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_LETTER_SETS_FILE}`) return "abcdefg\n";
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_NEVER_GOAL_WORDS_FILE}`) return "";
        if (path === `${ANAGRAM_POOL_PATH}/${POOL_BRITISH_SPELLINGS_FILE}`) return "";
        return "abcdefg abcd abcdefg\n";
      },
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
