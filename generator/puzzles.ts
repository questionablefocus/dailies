import { parsePuzzle as parseAnagramPuzzle, repeatKeyOf as anagramRepeatKeyOf } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { parsePuzzle as parseWordGuessPuzzle, repeatKeyOf as wordGuessRepeatKeyOf } from "../games/word-guess/puzzle";
import type { CalendarDate } from "../server/shared/calendar-date";
import { ANAGRAM_GENERATOR_VERSION, generateAnagramPuzzle } from "./anagram/generate";
import type { AnagramPool } from "./anagram/pool";
import { validateAnagramPuzzleFromPool } from "./anagram/validate";
import type { PuzzleSeeder } from "./seeded-random";
import { WORD_GUESS_GENERATOR_VERSION, generateWordGuessPuzzle } from "./word-guess/generate";
import { validateWordGuessPuzzle } from "./word-guess/validate";

/** A generated puzzle for one game on one date, ready to publish. */
export interface ScheduledPuzzle {
  game: GameSlug;
  date: CalendarDate;
  generatorVersion: string;
  definition: unknown;
}

/**
 * One game's generator and validator. A puzzle may not repeat an earlier one: each game names the part of a
 * definition that must be new (its repeat key, defined with the game's puzzle), and callers pass the keys already
 * used. Generating and validating are async because a Wordsmith pool shard is imported the first time it's needed.
 */
export interface PuzzleMaker {
  generatorVersion: string;
  /** The Guesswork answer or the Wordsmith letter set; undefined if the definition doesn't parse. */
  repeatKeyOf(definition: unknown): string | undefined;
  generate(seed: string, usedKeys: ReadonlySet<string>): Promise<unknown>;
  /** Everything wrong with a definition. No problems means it can be published. */
  validate(definition: unknown, usedKeys: ReadonlySet<string>): Promise<string[]>;
}

export type PuzzleMakers = Record<GameSlug, PuzzleMaker>;

/** What the generators pick puzzles from: the Guesswork answers and the Wordsmith puzzle pool. */
export interface PuzzleSources {
  wordGuessAnswers: readonly string[];
  anagramPool: AnagramPool;
}

/**
 * Every game's maker. Cheap: generating is a seeded pick from unused answers or pool entries, and Wordsmith loads only
 * the pool shards holding the puzzles it picks or checks.
 */
export function createPuzzleMakers({ wordGuessAnswers, anagramPool }: PuzzleSources): PuzzleMakers {
  const answers = new Set(wordGuessAnswers);

  return {
    "word-guess": {
      generatorVersion: WORD_GUESS_GENERATOR_VERSION,
      repeatKeyOf: (definition) => {
        const puzzle = parseWordGuessPuzzle(definition);
        return puzzle && wordGuessRepeatKeyOf(puzzle);
      },
      generate: async (seed, usedAnswers) => generateWordGuessPuzzle(seed, wordGuessAnswers, usedAnswers),
      validate: async (definition, usedAnswers) => validateWordGuessPuzzle(definition, { answers, usedAnswers }),
    },
    anagram: {
      generatorVersion: ANAGRAM_GENERATOR_VERSION,
      repeatKeyOf: (definition) => {
        const puzzle = parseAnagramPuzzle(definition);
        return puzzle && anagramRepeatKeyOf(puzzle);
      },
      generate: (seed, usedLetterSets) => generateAnagramPuzzle(seed, anagramPool, usedLetterSets),
      validate: (definition, usedLetterSets) =>
        validateAnagramPuzzleFromPool(definition, { pool: anagramPool, usedLetterSets }),
    },
  };
}

function rememberRepeatKey(maker: PuzzleMaker, definition: unknown, usedKeys: Set<string>) {
  const key = maker.repeatKeyOf(definition);
  if (key !== undefined) usedKeys.add(key);
}

/** One date of a generated schedule: a valid puzzle, or the problems that keep it from being published. */
export type GeneratedPuzzle =
  | { status: "valid"; puzzle: ScheduledPuzzle }
  | { status: "invalid"; game: GameSlug; date: CalendarDate; problems: string[] };

/**
 * Generates a puzzle for each date in order and validates it against the repeat keys of every earlier puzzle of the
 * game, including the ones generated before it, so answers and letter sets never repeat.
 */
export async function generateSchedule(
  maker: PuzzleMaker,
  seeder: PuzzleSeeder,
  game: GameSlug,
  dates: readonly CalendarDate[],
  earlierKeys: ReadonlySet<string> = new Set(),
): Promise<GeneratedPuzzle[]> {
  const usedKeys = new Set(earlierKeys);
  const schedule: GeneratedPuzzle[] = [];
  for (const date of dates) {
    // oxlint-disable-next-line no-await-in-loop -- each puzzle must not repeat the ones before it
    const definition = await maker.generate(await seeder(game, date), usedKeys);
    // oxlint-disable-next-line no-await-in-loop -- each puzzle must not repeat the ones before it
    const problems = await maker.validate(definition, usedKeys);
    if (problems.length > 0) {
      schedule.push({ status: "invalid", game, date, problems });
      continue;
    }
    rememberRepeatKey(maker, definition, usedKeys);
    schedule.push({ status: "valid", puzzle: { game, date, generatorVersion: maker.generatorVersion, definition } });
  }
  return schedule;
}

/** The valid puzzles of a generated schedule, ready to publish. */
export function validPuzzlesOf(schedule: readonly GeneratedPuzzle[]): ScheduledPuzzle[] {
  return schedule.flatMap((generated) => (generated.status === "valid" ? [generated.puzzle] : []));
}

/**
 * Lists the problems in a schedule, in date order per game. Each puzzle is also checked
 * against the earlier puzzles of its game, so repeats are caught.
 */
export async function findScheduleProblems(
  makers: PuzzleMakers,
  puzzles: readonly ScheduledPuzzle[],
): Promise<string[]> {
  const usedKeysByGame = new Map<GameSlug, Set<string>>();
  const inDateOrder = [...puzzles];
  inDateOrder.sort((first, second) => first.date.localeCompare(second.date));
  const problems: string[] = [];
  for (const puzzle of inDateOrder) {
    const maker = makers[puzzle.game];
    if (!maker) {
      problems.push(`${puzzle.date} ${String(puzzle.game)}: unknown game`);
      continue;
    }
    const usedKeys = usedKeysByGame.get(puzzle.game) ?? new Set<string>();
    usedKeysByGame.set(puzzle.game, usedKeys);
    // oxlint-disable-next-line no-await-in-loop -- each puzzle is checked against the ones before it
    const puzzleProblems = await maker.validate(puzzle.definition, usedKeys);
    rememberRepeatKey(maker, puzzle.definition, usedKeys);
    problems.push(...puzzleProblems.map((problem) => `${puzzle.date} ${puzzle.game}: ${problem}`));
  }
  return problems;
}
