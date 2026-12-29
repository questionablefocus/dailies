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
} from "./game";
import { isFiveLetterWord, parsePuzzle, repeatKeyOf, type WordGuessPuzzle } from "./puzzle";
import { shareText } from "./share";

/**
 * Guesswork's rules. New guesses are checked against the valid-guess list; saved guesses were checked when they were
 * made, so they are read back as any five-letter words. Guesses are made in order, so progress from two places isn't
 * merged. A play counts toward the streak once it's finished, won or lost.
 */
export const guessworkRules: GameRules<WordGuessPuzzle, WordGuessProgress, WordGuessOutcome> = {
  game: "word-guess",
  parsePuzzle,
  repeatKeyOf,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot, saved, wordLists) =>
    progressIfValid(
      replayProgress(puzzle, snapshot, (guess) => saved?.guesses.includes(guess) || wordLists.isValidWordGuess(guess)),
    ),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored, isFiveLetterWord)),
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak: isFinished,
  shareText,
};
