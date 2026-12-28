import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import type { CalendarDate } from "../server/shared/calendar-date";
import { createAnagramDictionary } from "./anagram/dictionary";
import { ANAGRAM_GENERATOR_VERSION, generateAnagramPuzzle } from "./anagram/generate";
import { validateAnagramPuzzle } from "./anagram/validate";
import type { PuzzleSeeder } from "./seeded-random";
import { WORD_GUESS_GENERATOR_VERSION, generateWordGuessPuzzle } from "./word-guess/generate";
import { validateWordGuessPuzzle } from "./word-guess/validate";
import type { WordLists } from "./words/word-lists";

/** A generated puzzle for one game on one date, ready to publish. */
export interface ScheduledPuzzle {
  game: GameSlug;
  date: CalendarDate;
  generatorVersion: string;
  definition: unknown;
}

/**
 * One game's generator and validator. A puzzle may not repeat an earlier one: each game names the part of a
 * definition that must be new (its repeat key), and callers pass the keys already used.
 */
export interface PuzzleMaker {
  generatorVersion: string;
  /** The Guesswork answer or the Wordsmith letter set; undefined if the definition doesn't parse. */
  repeatKeyOf(definition: unknown): string | undefined;
  generate(seed: string, usedKeys: ReadonlySet<string>): unknown;
  /** Everything wrong with a definition. No problems means it can be published. */
  validate(definition: unknown, usedKeys: ReadonlySet<string>): string[];
}

export type PuzzleMakers = Record<GameSlug, PuzzleMaker>;

/** Indexes the word lists once (the Wordsmith dictionary is the costly part) and returns every game's maker. */
export function createPuzzleMakers(wordLists: WordLists): PuzzleMakers {
  const answers = new Set(wordLists.wordGuessAnswers);
  const guesses = new Set(wordLists.wordGuessGuesses);
  const dictionary = createAnagramDictionary(wordLists.anagramDictionary);

  return {
    "word-guess": {
      generatorVersion: WORD_GUESS_GENERATOR_VERSION,
      repeatKeyOf: (definition) => parseWordGuessPuzzle(definition)?.answer,
      generate: (seed, usedAnswers) => generateWordGuessPuzzle(seed, wordLists.wordGuessAnswers, usedAnswers),
      validate: (definition, usedAnswers) => validateWordGuessPuzzle(definition, { answers, guesses, usedAnswers }),
    },
    anagram: {
      generatorVersion: ANAGRAM_GENERATOR_VERSION,
      repeatKeyOf: (definition) => parseAnagramPuzzle(definition)?.letters.join(""),
      generate: (seed, usedLetterSets) => generateAnagramPuzzle(seed, dictionary, usedLetterSets),
      validate: (definition, usedLetterSets) => validateAnagramPuzzle(definition, { dictionary, usedLetterSets }),
    },
  };
}

function rememberRepeatKey(maker: PuzzleMaker, definition: unknown, usedKeys: Set<string>) {
  const key = maker.repeatKeyOf(definition);
  if (key !== undefined) usedKeys.add(key);
}

/** The repeat keys of a game's earlier puzzles, worked out once so each new puzzle only adds its own. */
export function usedRepeatKeys(maker: PuzzleMaker, definitions: readonly unknown[]): Set<string> {
  return new Set(definitions.flatMap((definition) => maker.repeatKeyOf(definition) ?? []));
}

/** One date of a generated schedule: a valid puzzle, or the problems that keep it from being published. */
export type GeneratedPuzzle =
  | { status: "valid"; puzzle: ScheduledPuzzle }
  | { status: "invalid"; game: GameSlug; date: CalendarDate; problems: string[] };

/**
 * Generates a puzzle for each date in order and validates it against every earlier puzzle of the game,
 * including the ones generated before it, so answers and letter sets never repeat.
 */
export async function generateSchedule(
  maker: PuzzleMaker,
  seeder: PuzzleSeeder,
  game: GameSlug,
  dates: readonly CalendarDate[],
  earlierDefinitions: readonly unknown[] = [],
): Promise<GeneratedPuzzle[]> {
  const usedKeys = usedRepeatKeys(maker, earlierDefinitions);
  const schedule: GeneratedPuzzle[] = [];
  for (const date of dates) {
    // oxlint-disable-next-line no-await-in-loop -- each puzzle must not repeat the ones before it
    const definition = maker.generate(await seeder(game, date), usedKeys);
    const problems = maker.validate(definition, usedKeys);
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
export function findScheduleProblems(makers: PuzzleMakers, puzzles: readonly ScheduledPuzzle[]): string[] {
  const usedKeysByGame = new Map<GameSlug, Set<string>>();
  const inDateOrder = [...puzzles];
  inDateOrder.sort((first, second) => first.date.localeCompare(second.date));
  return inDateOrder.flatMap((puzzle) => {
    const maker = makers[puzzle.game];
    if (!maker) return [`${puzzle.date} ${String(puzzle.game)}: unknown game`];
    const usedKeys = usedKeysByGame.get(puzzle.game) ?? new Set<string>();
    usedKeysByGame.set(puzzle.game, usedKeys);
    const problems = maker.validate(puzzle.definition, usedKeys);
    rememberRepeatKey(maker, puzzle.definition, usedKeys);
    return problems.map((problem) => `${puzzle.date} ${puzzle.game}: ${problem}`);
  });
}
