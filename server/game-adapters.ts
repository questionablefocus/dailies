import { countsForStreak, outcomeOf } from "../games/anagram/outcome";
import {
  type AnagramProgress,
  hasStarted as anagramHasStarted,
  validateProgress as validateAnagramProgress,
} from "../games/anagram/progress";
import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import {
  countsTowardStreak as wordGuessCountsTowardStreak,
  gameOutcome,
  gameStatus,
  hasStarted as wordGuessHasStarted,
  validateProgress as validateWordGuessProgress,
  type WordGuessProgress,
} from "../games/word-guess/game";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import { isValidWordGuess } from "./word-lists";

/** One game's rules, as the server needs them. */
interface GameRules<Puzzle, Progress> {
  parseDefinition(definition: unknown): Puzzle | undefined;
  /** Replays a client's snapshot through the rules: the normalised progress, or why it was refused. */
  validateProgress(puzzle: Puzzle, snapshot: unknown): { valid: true; progress: Progress } | { valid: false };
  /** True once the player has made a move; a play with none is never saved. */
  hasStarted(progress: Progress): boolean;
  /** True when `next` only adds to `stored`, never rewriting what was already played. */
  extendsProgress(stored: Progress, next: Progress): boolean;
  isFinished(puzzle: Puzzle, progress: Progress): boolean;
  outcome(puzzle: Puzzle, progress: Progress): unknown;
  countsTowardStreak(puzzle: Puzzle, progress: Progress): boolean;
}

export interface ProgressState {
  progress: unknown;
  finished: boolean;
  outcome: unknown;
  countsTowardStreak: boolean;
}

export type ProgressCheck = { accepted: true; state: ProgressState } | { accepted: false; reason: ProgressRejection };

export type ProgressRejection = "invalid_progress" | "no_moves" | "progress_rewound";

/** What every context needs from a game, without knowing which game it is. */
export interface GameAdapter {
  /** Returns the definition if it has the shape this game's puzzles need. */
  parseDefinition(definition: unknown): unknown;
  /** Checks a progress snapshot for a puzzle, given the progress saved so far (if any). */
  checkProgress(definition: unknown, snapshot: unknown, storedProgress: unknown): ProgressCheck;
}

function adapt<Puzzle, Progress>(rules: GameRules<Puzzle, Progress>): GameAdapter {
  return {
    parseDefinition: rules.parseDefinition,
    checkProgress(definition, snapshot, storedProgress) {
      const puzzle = rules.parseDefinition(definition);
      const validation = puzzle && rules.validateProgress(puzzle, snapshot);
      if (!puzzle || !validation?.valid) return { accepted: false, reason: "invalid_progress" };
      const { progress } = validation;
      if (storedProgress === undefined && !rules.hasStarted(progress)) return { accepted: false, reason: "no_moves" };
      if (storedProgress !== undefined && !rules.extendsProgress(storedProgress as Progress, progress)) {
        return { accepted: false, reason: "progress_rewound" };
      }
      return {
        accepted: true,
        state: {
          progress,
          finished: rules.isFinished(puzzle, progress),
          outcome: rules.outcome(puzzle, progress),
          countsTowardStreak: rules.countsTowardStreak(puzzle, progress),
        },
      };
    },
  };
}

function startsWith(list: readonly string[], prefix: readonly string[]): boolean {
  return prefix.every((item, index) => list[index] === item);
}

const gameAdapters: Record<GameSlug, GameAdapter> = {
  "word-guess": adapt({
    parseDefinition: parseWordGuessPuzzle,
    validateProgress: (puzzle, snapshot) => validateWordGuessProgress(puzzle, snapshot, isValidWordGuess),
    hasStarted: wordGuessHasStarted,
    extendsProgress: (stored: WordGuessProgress, next) => startsWith(next.guesses, stored.guesses),
    isFinished: (puzzle, progress) => gameStatus(puzzle, progress) !== "in_progress",
    outcome: gameOutcome,
    countsTowardStreak: wordGuessCountsTowardStreak,
  }),
  anagram: adapt({
    parseDefinition: parseAnagramPuzzle,
    validateProgress: validateAnagramProgress,
    hasStarted: anagramHasStarted,
    extendsProgress: (stored: AnagramProgress, next) => startsWith(next.foundWords, stored.foundWords),
    isFinished: () => false,
    outcome: outcomeOf,
    countsTowardStreak: (puzzle, progress) => countsForStreak(outcomeOf(puzzle, progress)),
  }),
};

export function adapterFor(game: GameSlug): GameAdapter {
  return gameAdapters[game];
}
