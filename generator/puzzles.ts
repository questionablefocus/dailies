import type { AnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import type { WordGuessPuzzle } from "../games/word-guess/puzzle";
import { createAnagramDictionary } from "./anagram/dictionary";
import { ANAGRAM_GENERATOR_VERSION, generateAnagramPuzzle } from "./anagram/generate";
import { validateAnagramPuzzle } from "./anagram/validate";
import { WORD_GUESS_GENERATOR_VERSION, generateWordGuessPuzzle } from "./word-guess/generate";
import { validateWordGuessPuzzle } from "./word-guess/validate";
import type { WordLists } from "./words/word-lists";

/** A generated puzzle for one game on one date, ready to publish. */
export interface ScheduledPuzzle {
  game: GameSlug;
  date: string;
  generatorVersion: string;
  definition: unknown;
}

/** One game's generator and validator, given the puzzles already scheduled before this one. */
interface PuzzleMaker {
  generatorVersion: string;
  generate(date: string, earlierDefinitions: readonly unknown[]): unknown;
  validate(definition: unknown, earlierDefinitions: readonly unknown[]): string[];
}

export function createPuzzleMakers(wordLists: WordLists): Record<GameSlug, PuzzleMaker> {
  const answers = new Set(wordLists.wordGuessAnswers);
  const guesses = new Set(wordLists.wordGuessGuesses);
  const dictionary = createAnagramDictionary(wordLists.anagramDictionary);

  return {
    "word-guess": {
      generatorVersion: WORD_GUESS_GENERATOR_VERSION,
      generate: (date, earlier) => generateWordGuessPuzzle(date, wordLists.wordGuessAnswers, usedAnswers(earlier)),
      validate: (definition, earlier) =>
        validateWordGuessPuzzle(definition, { answers, guesses, usedAnswers: usedAnswers(earlier) }),
    },
    anagram: {
      generatorVersion: ANAGRAM_GENERATOR_VERSION,
      generate: (date, earlier) => generateAnagramPuzzle(date, dictionary, usedLetterSets(earlier)),
      validate: (definition, earlier) =>
        validateAnagramPuzzle(definition, { dictionary, usedLetterSets: usedLetterSets(earlier) }),
    },
  };
}

function usedAnswers(definitions: readonly unknown[]): Set<string> {
  return new Set(
    definitions.flatMap((definition) => {
      const answer = (definition as Partial<WordGuessPuzzle> | null)?.answer;
      return typeof answer === "string" ? [answer] : [];
    }),
  );
}

function usedLetterSets(definitions: readonly unknown[]): Set<string> {
  return new Set(
    definitions.flatMap((definition) => {
      const letters = (definition as Partial<AnagramPuzzle> | null)?.letters;
      return Array.isArray(letters) ? [letters.join("")] : [];
    }),
  );
}

/** Generates one puzzle per day from `fromDate`, never repeating an earlier puzzle's answer or letters. */
export function generateSchedule(
  maker: PuzzleMaker,
  game: GameSlug,
  fromDate: string,
  days: number,
  earlierDefinitions: readonly unknown[] = [],
): ScheduledPuzzle[] {
  const definitions = [...earlierDefinitions];
  return datesFrom(fromDate, days).map((date) => {
    const definition = maker.generate(date, definitions);
    definitions.push(definition);
    return { game, date, generatorVersion: maker.generatorVersion, definition };
  });
}

/**
 * Lists the problems in a schedule, in date order per game. Each puzzle is also checked
 * against the earlier puzzles of its game, so repeats are caught.
 */
export function findScheduleProblems(
  makers: Record<GameSlug, PuzzleMaker>,
  puzzles: readonly ScheduledPuzzle[],
): string[] {
  const earlierByGame = new Map<GameSlug, unknown[]>();
  const inDateOrder = [...puzzles];
  inDateOrder.sort((first, second) => first.date.localeCompare(second.date));
  return inDateOrder.flatMap((puzzle) => {
    const maker = makers[puzzle.game];
    if (!maker) return [`${puzzle.date} ${String(puzzle.game)}: unknown game`];
    const earlier = earlierByGame.get(puzzle.game) ?? [];
    const problems = maker.validate(puzzle.definition, earlier);
    earlierByGame.set(puzzle.game, [...earlier, puzzle.definition]);
    return problems.map((problem) => `${puzzle.date} ${puzzle.game}: ${problem}`);
  });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function datesFrom(fromDate: string, days: number): string[] {
  const start = new Date(`${fromDate}T00:00:00Z`);
  if (!ISO_DATE.test(fromDate) || Number.isNaN(start.getTime())) {
    throw new Error(`Expected a date as YYYY-MM-DD, got "${fromDate}"`);
  }
  return Array.from({ length: days }, (_, offset) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  });
}
