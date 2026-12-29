import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

import { evaluateGuess } from "../../../games/word-guess/evaluation";
import { gameOutcome } from "../../../games/word-guess/game";
import { shareText } from "../../../games/word-guess/share";
import { Board } from "./Board";
import { type GameKey, Keyboard } from "./Keyboard";
import { ResultPanel } from "./ResultPanel";
import { FEEDBACK_LABELS } from "./tileStyles";
import { type GuessworkGameOptions, useGuessworkGame } from "./useGuessworkGame";

export interface GuessworkGameProps extends GuessworkGameOptions {
  /** Shown in the share text, e.g. "Guesswork #12". */
  puzzleNumber: number;
}

export function GuessworkGame({ puzzle, puzzleNumber, progress, onProgress }: GuessworkGameProps) {
  const game = useGuessworkGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  usePhysicalKeyboard(game.pressKey);

  return (
    <div className="flex flex-col gap-4">
      <Board
        answer={puzzle.answer}
        guesses={progress.guesses}
        currentGuess={game.currentGuess}
        revealingRowIndex={game.revealingRowIndex}
        rejectionCount={game.rejectionCount}
      />
      <output aria-live="polite" className="block h-6 text-center font-semibold text-slate-900">
        {game.rejectionMessage}
      </output>
      <p aria-live="polite" className="sr-only">
        {describeLatestGuess(puzzle.answer, progress.guesses)}
      </p>
      {game.isFinished ? (
        <ResultPanel
          solved={gameOutcome(puzzle, progress).solved}
          guessCount={progress.guesses.length}
          answer={puzzle.answer}
          shareText={shareText(puzzleNumber, puzzle, progress) ?? ""}
        />
      ) : (
        <Keyboard letterFeedback={game.letterFeedback} onKey={game.pressKey} enabled={isHydrated} />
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

function usePhysicalKeyboard(onKey: (key: GameKey) => void) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isInteractiveElement(event.target)) return;
    if (event.key === "Enter" || event.key === "Backspace" || /^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      onKey(event.key);
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

/**
 * Keys pressed on a focused button or link belong to it (e.g. Enter on "Share result"), not to the game, and so do
 * keys pressed while a dialog (such as How to play) is open.
 */
function isInteractiveElement(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("button, a, input, textarea, select, dialog") !== null;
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
