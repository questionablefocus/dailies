import { useSyncExternalStore } from "react";

import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";

import { evaluateGuess } from "../../../games/word-guess/evaluation";
import { outcomeOf } from "../../../games/word-guess/game";
import { shareText } from "../../../games/word-guess/share";
import { Board } from "./Board";
import { Keyboard } from "./Keyboard";
import { ResultPanel } from "./ResultPanel";
import { FEEDBACK_LABELS } from "./tileStyles";
import { type GuessworkGameOptions, useGuessworkGame } from "./useGuessworkGame";

export interface GuessworkGameProps extends GuessworkGameOptions {
  /** Shown in the share text, e.g. "Guesswork #12". */
  puzzleNumber: number;
  /** The puzzle's permalink, which ends the share text. */
  puzzleUrl: string;
}

export function GuessworkGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GuessworkGameProps) {
  const game = useGuessworkGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  usePhysicalKeyboard({ onLetter: game.typeLetter, onBackspace: game.deleteLetter, onEnter: game.submitGuess });

  return (
    <div className="flex flex-col gap-4">
      <Board
        answer={puzzle.answer}
        guesses={progress.guesses}
        currentGuess={game.currentGuess}
        revealingRowIndex={game.revealingRowIndex}
        rejectionCount={game.rejection?.count ?? 0}
      />
      <FeedbackMessage feedback={game.rejection} className="block h-6 text-center font-semibold text-slate-900" />
      <p aria-live="polite" className="sr-only">
        {describeLatestGuess(puzzle.answer, progress.guesses)}
      </p>
      {game.isFinished ? (
        <ResultPanel
          solved={outcomeOf(puzzle, progress).solved}
          guessCount={progress.guesses.length}
          answer={puzzle.answer}
          shareText={shareText(puzzleNumber, puzzle, progress, puzzleUrl) ?? ""}
          puzzleUrl={puzzleUrl}
        />
      ) : (
        <Keyboard
          letterFeedback={game.letterFeedback}
          onLetter={game.typeLetter}
          onDelete={game.deleteLetter}
          onEnter={game.submitGuess}
          enabled={isHydrated}
        />
      )}
    </div>
  );
}

/** Spells out the feedback for screen reader users, e.g. "Guess 2, CRANE: C correct, ...". */
function describeLatestGuess(answer: string, guesses: readonly string[]): string {
  const guess = guesses.at(-1);
  if (!guess) return "";
  const letters = evaluateGuess(answer, guess).map(
    (feedback, index) => `${guess[index]?.toUpperCase()} ${FEEDBACK_LABELS[feedback]}`,
  );
  return `Guess ${guesses.length}, ${guess.toUpperCase()}: ${letters.join(", ")}`;
}

const subscribeToNothing = () => () => {};

/** False while server-rendered or hydrating, true once the page is interactive. */
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}
