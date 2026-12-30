import { useEffect, useRef } from "react";

import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import { canUndo } from "../../../games/sudoku/board";
import type { SudokuPhase, SudokuProgress } from "../../../games/sudoku/progress";
import type { PublicSudokuPuzzle } from "../../../games/sudoku/puzzle";
import { difficultyName, shareText } from "../../../games/sudoku/share";
import { MOVE_LIMIT_MESSAGE } from "./feedback";
import { Grid, type GridHandle } from "./Grid";
import { NumberPad } from "./NumberPad";
import { ResultPanel } from "./ResultPanel";
import { sudokuUi } from "./ui";
import { ARROW_KEYS, useSudokuGame } from "./useSudokuGame";

export interface SudokuGameProps {
  puzzle: PublicSudokuPuzzle;
  puzzleNumber: number;
  /** The player's move log, owned by the page (which saves it). */
  progress: SudokuProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SudokuProgress) => void;
}

export function SudokuGame({ puzzle, puzzleNumber, progress, onProgress }: SudokuGameProps) {
  const game = useSudokuGame({ puzzle, progress, onProgress });
  const { phase, outcome } = game;
  const share = shareText(puzzleNumber, outcome);
  const focusTargets = useFocusOnPhaseChange(phase);
  useSudokuKeyboard(game, phase === "playing");

  return (
    <div className="flex flex-col items-center gap-4">
      <p className={`rounded-full px-3 py-0.5 text-sm font-medium ${sudokuUi.theme.soft}`}>
        {difficultyName(puzzle.difficulty)}
      </p>
      {phase === "solved" ? (
        <ResultPanel outcome={outcome} headingRef={focusTargets.resultHeading} />
      ) : (
        <FeedbackMessage
          feedback={game.feedback}
          label="Feedback"
          className="flex min-h-9 items-center text-center"
          messageClassName={() => "rounded-full bg-sky-100 px-4 py-1 font-medium text-sky-950"}
        />
      )}
      <Grid
        ref={focusTargets.grid}
        puzzle={puzzle}
        board={game.board}
        clashes={game.clashes}
        selected={game.selected}
        locked={phase !== "playing"}
        onSelect={game.select}
      />
      {phase === "playing" && (
        <NumberPad
          notesMode={game.notesMode}
          canUndo={canUndo(game.board)}
          onDigit={game.enterDigit}
          onToggleNotes={game.toggleNotesMode}
          onClear={game.clear}
          onUndo={game.undo}
        />
      )}
      {phase === "out-of-moves" && (
        <p ref={focusTargets.moveLimit} tabIndex={-1} className="text-center text-stone-700 outline-none">
          {MOVE_LIMIT_MESSAGE}.
        </p>
      )}
      {share && <ShareButton text={share} />}
    </div>
  );
}

/** On a physical keyboard: 1–9 fill in the selected cell, Backspace or Delete clears it, N toggles notes and the arrow keys move the selection. */
function useSudokuKeyboard(game: ReturnType<typeof useSudokuGame>, enabled: boolean) {
  const digitKeys = Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => [String(digit), () => game.enterDigit(digit)]),
  );
  const arrowKeys = Object.fromEntries(ARROW_KEYS.map((key) => [key, () => game.moveSelection(key)]));
  usePhysicalKeyboard(
    {
      otherKeys: { ...digitKeys, ...arrowKeys, n: game.toggleNotesMode, N: game.toggleNotesMode },
      onBackspace: game.clear,
      onDelete: game.clear,
    },
    { enabled },
  );
}

/**
 * Moves focus as the play changes phase, since the grid is disabled once it's over: to the result heading on a solve
 * (so it is announced), and to the move-limit message at the cap. Nothing moves on the first render, so a reloaded
 * puzzle keeps focus where the browser put it.
 */
function useFocusOnPhaseChange(phase: SudokuPhase) {
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const grid = useRef<GridHandle>(null);
  const moveLimit = useRef<HTMLParagraphElement>(null);
  const shownPhase = useRef(phase);

  useEffect(() => {
    if (shownPhase.current === phase) return;
    shownPhase.current = phase;
    const target = { solved: resultHeading, playing: grid, "out-of-moves": moveLimit }[phase];
    target.current?.focus();
  }, [phase]);

  return { resultHeading, grid, moveLimit };
}
