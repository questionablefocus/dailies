import { type GameRules, progressIfValid } from "../game-rules";
import {
  extendsProgress,
  hasStarted,
  isFinished,
  outcomeOf,
  parseOutcome,
  replayProgress,
  startProgress,
  type WordGuessOutcome,
  type WordGuessProgress,
  type IsValidGuess,
} from "./game";
import { isFiveLetterWord, parsePuzzle, repeatKeyOf, type WordGuessPuzzle } from "./puzzle";

/** What checking new Guesswork guesses needs: the valid-guess list, which lives outside the rules. */
export interface GuessworkMoveDeps {
  isValidGuess: IsValidGuess;
}

/**
 * Guesswork's rules. New guesses are checked against the valid-guess list; saved guesses were checked when they were
 * made, so they are read back as any five-letter words. Guesses are made in order, so progress from two places isn't
 * merged. A play counts toward the streak once it's finished, won or lost.
 */
export const guessworkRules: GameRules<WordGuessPuzzle, WordGuessProgress, WordGuessOutcome, GuessworkMoveDeps> = {
  game: "word-guess",
  parsePuzzle,
  repeatKeyOf,
  /** The answer is sent to the browser, so guesses are checked there and play works offline. */
  publicDefinition: (puzzle) => puzzle,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot, saved, { isValidGuess }) =>
    progressIfValid(
      replayProgress(puzzle, snapshot, (guess, index) => saved?.guesses[index] === guess || isValidGuess(guess)),
    ),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored, isFiveLetterWord)),
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak: isFinished,
};
