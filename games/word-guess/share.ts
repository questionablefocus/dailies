import { withPuzzleLink } from "../share-link";
import { type LetterFeedback, evaluateGuess } from "./evaluation";
import { type WordGuessProgress, gameStatus } from "./game";
import { MAX_GUESSES, type WordGuessPuzzle } from "./puzzle";

export const SHARE_SQUARES: Record<LetterFeedback, string> = {
  correct: "🟩",
  present: "🟨",
  absent: "⬛",
};

/**
 * A spoiler-free summary of a finished game, e.g. `Guesswork #12 4/6` followed by one row of
 * squares per guess, then the puzzle's link. Returns `undefined` while the game is still in progress.
 */
export function shareText(
  puzzleNumber: number,
  puzzle: WordGuessPuzzle,
  progress: WordGuessProgress,
  puzzleUrl: string,
): string | undefined {
  const status = gameStatus(puzzle, progress);
  if (status === "in_progress") return undefined;

  const score = status === "won" ? progress.guesses.length : "X";
  const grid = progress.guesses.map((guess) => shareRow(puzzle.answer, guess));
  return withPuzzleLink([`Guesswork #${puzzleNumber} ${score}/${MAX_GUESSES}`, "", ...grid].join("\n"), puzzleUrl);
}

function shareRow(answer: string, guess: string): string {
  return evaluateGuess(answer, guess)
    .map((feedback) => SHARE_SQUARES[feedback])
    .join("");
}
