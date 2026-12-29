import { countsForStreak, outcomeOf } from "../games/anagram/outcome";
import { hasStarted as anagramHasStarted } from "../games/anagram/progress";
import { wordsmithProgressRules } from "../games/anagram/progress-rules";
import { repeatKeyOf as anagramRepeatKeyOf } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { type ProgressRules, validProgress } from "../games/progress-rules";
import {
  countsTowardStreak as wordGuessCountsTowardStreak,
  gameOutcome,
  gameStatus,
  hasStarted as wordGuessHasStarted,
  validateProgress as validateWordGuessProgress,
} from "../games/word-guess/game";
import { guessworkProgressRules } from "../games/word-guess/progress-rules";
import { repeatKeyOf as wordGuessRepeatKeyOf } from "../games/word-guess/puzzle";
import { isValidWordGuess } from "./word-lists";

/** One game's rules, as the server needs them: its shared progress rules, plus checking and scoring new progress. */
interface GameRules<Puzzle, Progress> extends ProgressRules<Puzzle, Progress> {
  /** What may never repeat across the game's puzzles, such as the Guesswork answer. */
  repeatKeyOf(puzzle: Puzzle): string;
  /**
   * Replays a client's snapshot through the rules and returns the progress to save, or undefined if it was refused.
   * Moves already in the saved progress were checked when they were made, so they stay valid even if a word list
   * changes.
   */
  validateProgress(puzzle: Puzzle, snapshot: unknown, saved: Progress | undefined): Progress | undefined;
  /** True once the player has made a move; a play with none is never saved. */
  hasStarted(progress: Progress): boolean;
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
  /** The definition's repeat key (what may never repeat across the game's puzzles), if the definition parses. */
  repeatKeyOf(definition: unknown): string | undefined;
  /** Checks a progress snapshot for a puzzle, given the progress saved so far (if any). */
  checkProgress(definition: unknown, snapshot: unknown, storedProgress: unknown): ProgressCheck;
}

/** Data the server stored itself no longer matches the game's rules: a server fault, never the client's. */
export class CorruptStoredDataError extends Error {
  override name = "CorruptStoredDataError";
}

function adapt<Puzzle, Progress>(rules: GameRules<Puzzle, Progress>): GameAdapter {
  function parseSavedProgress(puzzle: Puzzle, storedProgress: unknown): Progress {
    const stored = rules.parseStoredProgress(puzzle, storedProgress);
    if (stored === undefined) throw new CorruptStoredDataError("A saved play's progress no longer parses");
    return stored;
  }

  return {
    parseDefinition: rules.parsePuzzle,
    repeatKeyOf(definition) {
      const puzzle = rules.parsePuzzle(definition);
      return puzzle === undefined ? undefined : rules.repeatKeyOf(puzzle);
    },
    checkProgress(definition, snapshot, storedProgress) {
      const puzzle = rules.parsePuzzle(definition);
      if (!puzzle) throw new CorruptStoredDataError("A published puzzle definition no longer parses");
      const saved = storedProgress === undefined ? undefined : parseSavedProgress(puzzle, storedProgress);
      const checked = rules.validateProgress(puzzle, snapshot, saved);
      if (checked === undefined) return { accepted: false, reason: "invalid_progress" };
      const progress = saved && rules.mergeProgress ? rules.mergeProgress(puzzle, saved, checked) : checked;
      if (!saved && !rules.hasStarted(progress)) return { accepted: false, reason: "no_moves" };
      if (saved && !rules.extendsProgress(saved, progress)) return { accepted: false, reason: "progress_rewound" };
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

const gameAdapters: Record<GameSlug, GameAdapter> = {
  "word-guess": adapt({
    ...guessworkProgressRules,
    repeatKeyOf: wordGuessRepeatKeyOf,
    validateProgress: (puzzle, snapshot, saved) =>
      validProgress(
        validateWordGuessProgress(
          puzzle,
          snapshot,
          (guess) => saved?.guesses.includes(guess) || isValidWordGuess(guess),
        ),
      ),
    hasStarted: wordGuessHasStarted,
    isFinished: (puzzle, progress) => gameStatus(puzzle, progress) !== "in_progress",
    outcome: gameOutcome,
    countsTowardStreak: wordGuessCountsTowardStreak,
  }),
  anagram: adapt({
    ...wordsmithProgressRules,
    repeatKeyOf: anagramRepeatKeyOf,
    // A Wordsmith puzzle carries its own word list, so a snapshot is checked like stored progress.
    validateProgress: (puzzle, snapshot) => wordsmithProgressRules.parseStoredProgress(puzzle, snapshot),
    hasStarted: anagramHasStarted,
    isFinished: () => false,
    outcome: outcomeOf,
    countsTowardStreak: (puzzle, progress) => countsForStreak(outcomeOf(puzzle, progress)),
  }),
};

export function adapterFor(game: GameSlug): GameAdapter {
  return gameAdapters[game];
}
