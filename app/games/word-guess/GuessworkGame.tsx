import { useRef } from "react";

import { FeedbackMessage } from "~/components/feedback";
import { useFocusOnPhaseChange } from "~/components/focus-on-phase-change";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { guessworkRules } from "../../../games/word-guess";
import { evaluateGuess } from "../../../games/word-guess/evaluation";
import { outcomeOf } from "../../../games/word-guess/game";
import { shareText } from "../../../games/word-guess/share";
import { summarizeOutcome } from "../../../games/word-guess/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { Board } from "./Board";
import { Keyboard } from "./Keyboard";
import { GuessworkPuzzleStats } from "./PuzzleStats";
import { ResultPanel } from "./ResultPanel";
import { GuessworkRules } from "./Rules";
import { FEEDBACK_LABELS } from "./tileStyles";
import { useGuessworkGame } from "./useGuessworkGame";

export function GuessworkGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"word-guess">) {
  const game = useGuessworkGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const noFocusTarget = useRef<null>(null);

  useFocusOnPhaseChange(game.isFinished ? "finished" : "playing", {
    finished: resultHeading,
    playing: noFocusTarget,
  });
  usePhysicalKeyboard(
    { onLetter: game.typeLetter, onBackspace: game.deleteLetter, onEnter: game.submitGuess },
    { enabled: !game.isFinished },
  );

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
          shareText={shareText(puzzleNumber, puzzle, progress) ?? ""}
          puzzleUrl={puzzleUrl}
          headingRef={resultHeading}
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

export const guessworkBundle: GameBundle<"word-guess"> = {
  Game: GuessworkGame,
  rules: guessworkRules,
  Rules: GuessworkRules,
  PuzzleStatsDetail: GuessworkPuzzleStats,
  summarizeOutcome,
  resultsWaitForTheFinish: true,
};
