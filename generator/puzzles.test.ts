import { beforeAll, describe, expect, it, vi } from "vitest";

import { type AnagramPuzzle, parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import { type GameSlug, games } from "../games/catalog";
import { repeatKeyOf } from "../games/rules";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import { addDays, datesBetween } from "../server/shared/calendar-date";
import { diskDataFiles } from "./node/disk-data-files";
import {
  createPuzzleMakers,
  findScheduleProblems,
  generateSchedule,
  type PuzzleMaker,
  type PuzzleMakers,
  type ScheduledPuzzle,
  validPuzzlesOf,
} from "./puzzles";
import { createPuzzleSeeder, PoolExhaustedError, type PuzzleSeeder } from "./seeded-random";
import { readSudokuPool, sudokuPoolPath } from "./sudoku/pool";
import { WORD_GUESS_ANSWERS_FILE } from "./word-guess/maker";

let makers: PuzzleMakers;
let testSeeder: PuzzleSeeder;

const ALL_GAME_SLUGS: readonly GameSlug[] = games.map((game) => game.slug);

beforeAll(async () => {
  makers = createPuzzleMakers(diskDataFiles);
  testSeeder = await createPuzzleSeeder("test-seed-secret");
});

/** Generates `days` puzzles from `fromDate`, expecting every one of them to be valid. */
async function generateDays(
  game: GameSlug,
  fromDate: string,
  days: number,
  { seeder = testSeeder, earlier = [] as unknown[] } = {},
): Promise<ScheduledPuzzle[]> {
  const dates = datesBetween(fromDate, addDays(fromDate, days - 1));
  const schedule = await generateSchedule(makers[game], seeder, game, dates, repeatKeysOf(game, earlier));
  expect(schedule.filter((generated) => generated.status === "invalid")).toEqual([]);
  return validPuzzlesOf(schedule);
}

function generateYear(game: GameSlug, fromDate = "2027-01-01") {
  return generateDays(game, fromDate, 365);
}

function repeatKeysOf(game: GameSlug, definitions: readonly unknown[]): Set<string> {
  return new Set(definitions.flatMap((definition) => repeatKeyOf(game, definition) ?? []));
}

function validate(game: GameSlug, definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return makers[game].validate(definition, repeatKeysOf(game, earlier), "2027-01-01");
}

function answersOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.flatMap((puzzle) => parseWordGuessPuzzle(puzzle.definition)?.answer ?? []);
}

/** The five-letter words of `excluded.txt` (kept out of every list) and `excluded-answers.txt` (out of the answers). */
async function wordsKeptOutOfAnswers(): Promise<string[]> {
  const files = await Promise.all(["words/excluded.txt", "words/excluded-answers.txt"].map(diskDataFiles.read));
  return files.flatMap((text) => text.split("\n")).filter((line) => /^[a-z]{5}$/.test(line));
}

function letterSetsOf(schedule: ScheduledPuzzle[]): string[] {
  return schedule.flatMap((puzzle) => parseAnagramPuzzle(puzzle.definition)?.letters.join("") ?? []);
}

describe.each(ALL_GAME_SLUGS)("generating a year of %s puzzles", (game) => {
  it("produces one valid, non-repeating puzzle per day", async () => {
    const schedule = await generateYear(game);

    expect(schedule).toHaveLength(365);
    expect(schedule.at(-1)?.date).toBe("2027-12-31");
    expect(await findScheduleProblems(makers, schedule)).toEqual([]);
    const keys = schedule.map((puzzle) => repeatKeyOf(game, puzzle.definition));
    expect(new Set(keys).size).toBe(schedule.length);
  });

  it("produces the same puzzles for the same dates", async () => {
    expect(await generateDays(game, "2027-01-01", 14)).toEqual(await generateDays(game, "2027-01-01", 14));
  });

  it("produces different puzzles on different dates", async () => {
    const [today, tomorrow] = await generateDays(game, "2027-01-01", 2);
    expect(today?.definition).not.toEqual(tomorrow?.definition);
  });

  it("produces different puzzles with a different seed secret, so the source alone doesn't reveal them", async () => {
    const otherSeeder = await createPuzzleSeeder("another-secret");

    const withTestSecret = await generateDays(game, "2027-01-01", 5);
    const withOtherSecret = await generateDays(game, "2027-01-01", 5, { seeder: otherSeeder });

    expect(withOtherSecret.map((puzzle) => puzzle.definition)).not.toEqual(
      withTestSecret.map((puzzle) => puzzle.definition),
    );
  });
});

describe("the seed secret", () => {
  it("is required to seed puzzles", async () => {
    await expect(createPuzzleSeeder("")).rejects.toThrow("PUZZLE_SEED_SECRET is not set");
  });
});

describe("Guesswork generation", () => {
  it("never repeats an answer within a year", async () => {
    const answers = answersOf(await generateYear("word-guess"));
    expect(new Set(answers).size).toBe(answers.length);
  });

  it("never reuses the answer of an earlier puzzle", async () => {
    const lastYear = await generateYear("word-guess", "2026-01-01");
    const lastYearDefinitions = lastYear.map((puzzle) => puzzle.definition);
    const thisYear = await generateDays("word-guess", "2027-01-01", 365, { earlier: lastYearDefinitions });

    const lastYearAnswers = new Set(answersOf(lastYear));
    expect(answersOf(thisYear).filter((answer) => lastYearAnswers.has(answer))).toEqual([]);
  });

  it("never picks a word kept out of the answers, down to the last unused answer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const answerCount = (await diskDataFiles.read(WORD_GUESS_ANSWERS_FILE)).trim().split("\n").length;
    const everyAnswer = answersOf(await generateDays("word-guess", "2027-01-01", answerCount));
    warn.mockRestore();
    const keptOut = new Set(await wordsKeptOutOfAnswers());

    expect(new Set(everyAnswer).size).toBe(answerCount);
    expect(everyAnswer.filter((answer) => keptOut.has(answer))).toEqual([]);
  });

  it("refuses a word kept out of the answers as a puzzle's answer", async () => {
    const keptOut = await wordsKeptOutOfAnswers();
    const problems = await Promise.all(keptOut.map((answer) => validate("word-guess", { answer })));

    expect(keptOut.length).toBeGreaterThan(70);
    expect(problems.every((found) => found.some((problem) => /not in the answer list/.test(problem)))).toBe(true);
  });
});

describe("Wordsmith generation", () => {
  it("never repeats a letter set within a year", async () => {
    const letterSets = letterSetsOf(await generateYear("anagram"));
    expect(new Set(letterSets).size).toBe(letterSets.length);
  });

  it("keeps every puzzle between 20 and 80 words with at least one pangram", async () => {
    for (const puzzle of await generateYear("anagram")) {
      const definition = puzzle.definition as AnagramPuzzle;
      expect(definition.words.length).toBeGreaterThanOrEqual(20);
      expect(definition.words.length).toBeLessThanOrEqual(80);
      expect(definition.pangrams.length).toBeGreaterThan(0);
    }
  });

  it("stores seven goal words in each puzzle, at least 4 letters and mostly short, with at most one of 7 or more", async () => {
    for (const puzzle of await generateYear("anagram")) {
      const { goalWords = [], words, pangrams } = puzzle.definition as AnagramPuzzle;
      const lengths = goalWords.map((word) => word.length);
      expect(new Set(goalWords).size).toBe(7);
      expect(goalWords.every((word) => words.includes(word) && !pangrams.includes(word))).toBe(true);
      expect(Math.min(...lengths)).toBe(4);
      expect(lengths.filter((length) => length <= 5).length).toBeGreaterThanOrEqual(4);
      expect(lengths.filter((length) => length >= 7).length).toBeLessThanOrEqual(1);
    }
  });
});

describe("schedule validation and exhaustion handling", () => {
  it("flags an unknown game slug without crashing", async () => {
    const schedule = [{ game: "chess" as GameSlug, date: "2027-01-01", generatorVersion: "test", definition: {} }];
    const problems = await findScheduleProblems(makers, schedule);

    expect(problems).toContainEqual(expect.stringMatching(/unknown game/));
  });

  it("flags duplicate (game, date) entries", async () => {
    const schedule: ScheduledPuzzle[] = [
      { game: "word-guess", date: "2027-01-01", generatorVersion: "test", definition: { answer: "crane" } },
      { game: "word-guess", date: "2027-01-01", generatorVersion: "test", definition: { answer: "slate" } },
    ];
    const problems = await findScheduleProblems(makers, schedule);

    expect(problems).toContainEqual(expect.stringMatching(/2027-01-01 word-guess:.*duplicate/));
  });

  it("handles missing or non-string dates without crashing", async () => {
    const [puzzle] = await generateDays("sudoku", "2027-01-01", 1);
    const malformed = [
      { ...puzzle!, date: undefined as unknown as string },
      { ...puzzle!, date: null as unknown as string },
      { ...puzzle!, date: 20270101 as unknown as string },
      { ...puzzle!, date: "2027-02-30" },
      { ...puzzle!, date: "tomorrow" },
    ];

    const problems = await findScheduleProblems(makers, malformed);
    expect(problems).toHaveLength(5);
    expect(problems.every((problem) => /not a date/.test(problem))).toBe(true);
  });

  it("preserves valid earlier dates when a later date exhausts its pool", async () => {
    // Tuesday is medium (available), Wednesday is hard (all hard keys marked used).
    const hardKeys = readSudokuPool(await diskDataFiles.read(sudokuPoolPath("hard")), "hard").repeatKeys;
    const schedule = await generateSchedule(
      makers.sudoku,
      testSeeder,
      "sudoku",
      ["2026-12-29", "2026-12-30"],
      new Set(hardKeys),
    );

    expect(schedule).toHaveLength(2);
    expect(schedule[0]).toMatchObject({ status: "valid", puzzle: { game: "sudoku", date: "2026-12-29" } });
    expect(schedule[1]).toMatchObject({
      status: "invalid",
      game: "sudoku",
      date: "2026-12-30",
      problems: [expect.stringMatching(/hard Sudoku.*used/)],
    });
  });

  it("throws PoolExhaustedError when every date in the batch hits pool exhaustion", async () => {
    const hardKeys = readSudokuPool(await diskDataFiles.read(sudokuPoolPath("hard")), "hard").repeatKeys;

    await expect(
      generateSchedule(makers.sudoku, testSeeder, "sudoku", ["2026-12-30", "2026-12-31"], new Set(hardKeys)),
    ).rejects.toThrow(PoolExhaustedError);
  });

  it("rethrows unexpected maker errors immediately even after a valid puzzle", async () => {
    let calls = 0;
    const flakyMaker: PuzzleMaker = {
      generatorVersion: "test",
      generate: async () => {
        calls += 1;
        if (calls === 1) return { answer: "crane" };
        throw new Error("disk read error");
      },
      validate: async () => [],
    };

    await expect(generateSchedule(flakyMaker, testSeeder, "word-guess", ["2027-01-01", "2027-01-02"])).rejects.toThrow(
      "disk read error",
    );
  });

  it("logs a warning when a pool drops below 90 unused entries", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const hardKeys = readSudokuPool(await diskDataFiles.read(sudokuPoolPath("hard")), "hard").repeatKeys;
    const almostAllUsed = new Set(hardKeys.slice(0, hardKeys.length - 10));

    await generateSchedule(makers.sudoku, testSeeder, "sudoku", ["2026-12-30"], almostAllUsed);

    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/hard Sudoku.*9 unused/));
    warn.mockRestore();
  });
});

function validateWordGuess(definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return validate("word-guess", definition, earlier);
}

function validateAnagram(definition: unknown, earlier: unknown[] = []): Promise<string[]> {
  return validate("anagram", definition, earlier);
}

describe("validating Guesswork puzzles", () => {
  it("accepts a common five-letter answer", async () => {
    expect(await validateWordGuess({ answer: "crane" })).toEqual([]);
  });

  it("rejects an answer that isn't five lowercase letters", async () => {
    expect(await validateWordGuess({ answer: "Crane" })).toContainEqual(expect.stringMatching(/5 lowercase letters/));
    expect(await validateWordGuess({ answer: "cranes" })).toHaveLength(1);
    expect(await validateWordGuess({})).toHaveLength(1);
  });

  it("rejects a word that isn't in the answer list", async () => {
    expect(await validateWordGuess({ answer: "zzzzz" })).toContainEqual(
      expect.stringMatching(/not in the answer list/),
    );
  });

  it("rejects an answer that has been used before", async () => {
    expect(await validateWordGuess({ answer: "crane" }, [{ answer: "crane" }])).toContainEqual(
      expect.stringMatching(/used before/),
    );
  });

  it("catches a repeated answer in a schedule", async () => {
    const schedule: ScheduledPuzzle[] = ["2027-01-01", "2027-01-02"].map((date) => ({
      game: "word-guess",
      date,
      generatorVersion: "test",
      definition: { answer: "crane" },
    }));
    expect(await findScheduleProblems(makers, schedule)).toContainEqual(
      expect.stringMatching(/2027-01-02 word-guess:.*used before/),
    );
  });
});

describe("validating Wordsmith puzzles for publishing", () => {
  let puzzle: AnagramPuzzle;

  beforeAll(async () => {
    puzzle = parseAnagramPuzzle((await generateDays("anagram", "2027-01-01", 1))[0]?.definition)!;
  });

  it("accepts a generated puzzle, which is a puzzle from the pool", async () => {
    expect(await validateAnagram(puzzle)).toEqual([]);
  });

  it("rejects a puzzle without goal words", async () => {
    const { goalWords: _, ...withoutGoalWords } = puzzle;
    expect(await validateAnagram(withoutGoalWords)).toHaveLength(1);
  });

  it("rejects goal words other than the ones the generator chooses", async () => {
    const goalWords = puzzle.words.slice(0, 7);
    expect(await validateAnagram({ ...puzzle, goalWords })).toContainEqual(expect.stringMatching(/goal words must be/));
    expect(await validateAnagram({ ...puzzle, goalWords: "race" })).toHaveLength(1);
  });

  it("rejects a letter set that isn't in the pool", async () => {
    expect(await validateAnagram({ ...puzzle, letters: ["q", "u", "v", "w", "x", "y", "z"] })).toContainEqual(
      expect.stringMatching(/aren't in the puzzle pool/),
    );
  });

  it("rejects a puzzle whose words, pangrams or max score differ from the pool's", async () => {
    expect(await validateAnagram({ ...puzzle, words: puzzle.words.slice(1) })).toContainEqual(
      expect.stringMatching(/must be the pool's puzzle/),
    );
    expect(await validateAnagram({ ...puzzle, pangrams: [] })).toContainEqual(
      expect.stringMatching(/must be the pool's puzzle/),
    );
    expect(await validateAnagram({ ...puzzle, maxScore: puzzle.maxScore + 1 })).toContainEqual(
      expect.stringMatching(/must be the pool's puzzle/),
    );
  });

  it("catches bad letters", async () => {
    expect(await validateAnagram({ ...puzzle, letters: puzzle.letters.slice(1) })).toContainEqual(
      expect.stringMatching(/7 letters/),
    );
    const [first = "", ...others] = puzzle.letters;
    expect(await validateAnagram({ ...puzzle, letters: [first, first, ...others.slice(1)] })).toContainEqual(
      expect.stringMatching(/distinct/),
    );
    expect(await validateAnagram({ ...puzzle, letters: [...others, first] })).toContainEqual(
      expect.stringMatching(/sorted/),
    );
  });

  it("catches a letter set that has been used before", async () => {
    expect(await validateAnagram(puzzle, [puzzle])).toContainEqual(expect.stringMatching(/used before/));
  });

  it("rejects a definition with the wrong shape", async () => {
    expect(await validateAnagram({ letters: "abcdefg" })).toHaveLength(1);
  });
});
