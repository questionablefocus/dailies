import { type GameRules, progressIfValid } from "../game-rules";
import { type AnagramOutcome, countsTowardStreak, isFinished, outcomeOf, parseOutcome } from "./outcome";
import {
  type AnagramProgress,
  extendsProgress,
  hasStarted,
  mergeProgress,
  replayProgress,
  startProgress,
} from "./progress";
import { type AnagramPuzzle, parsePuzzle, repeatKeyOf } from "./puzzle";

/**
 * Wordsmith's rules. A puzzle carries its own word list, so new and saved progress are both checked against the puzzle
 * alone. Found words are a set, so progress from two places is merged. A play is finished, and counts toward the streak,
 * once it's done (every goal word found); the player can keep finding words after.
 */
export const wordsmithRules: GameRules<AnagramPuzzle, AnagramProgress, AnagramOutcome> = {
  game: "anagram",
  parsePuzzle,
  repeatKeyOf,
  /** The word list is sent to the browser, so found words are checked there and play works offline. */
  publicDefinition: (puzzle) => puzzle,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot) => progressIfValid(replayProgress(puzzle, snapshot)),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored)),
  extendsProgress,
  mergeProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
