import { useRef } from "react";

import { FeedbackMessage } from "~/components/feedback";
import { useFocusOnPhaseChange } from "~/components/focus-on-phase-change";
import { MoveLimitNotice } from "~/components/move-log";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import type { GridHandle } from "~/components/roving-grid";
import { ShareButton } from "~/components/ShareButton";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { sudokuRules } from "../../../games/sudoku";
import { canUndo } from "../../../games/sudoku/board";
import { difficultyName, shareText } from "../../../games/sudoku/share";
import { summarizeOutcome } from "../../../games/sudoku/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { Grid } from "./Grid";
import { NumberPad } from "./NumberPad";
import { SudokuPuzzleStats } from "./PuzzleStats";
import { ResultPanel } from "./ResultPanel";
import { SudokuRules } from "./Rules";
import { sudokuUi } from "./ui";
import { useSudokuGame } from "./useSudokuGame";

export function SudokuGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"sudoku">) {
  const game = useSudokuGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  const { phase, outcome } = game;
  const share = shareText(puzzleNumber, outcome);
  const focusTargets = useFocusTargets();
  // The grid is disabled once the play is over: focus goes to the result heading on a solve, so it is announced, and
  // to the move-limit notice at the cap.
  useFocusOnPhaseChange(phase, {
    solved: focusTargets.resultHeading,
    playing: focusTargets.grid,
    "out-of-moves": focusTargets.moveLimit,
  });
  useSudokuKeyboard(game, phase === "playing");

  return (
    <div className="@container flex w-full flex-col items-center gap-4">
      <p className={`rounded-full px-3 py-0.5 text-sm font-medium ${sudokuUi.theme.soft}`}>
        {difficultyName(puzzle.difficulty)}
      </p>
      {phase === "solved" ? (
        <ResultPanel outcome={outcome} headingRef={focusTargets.resultHeading} />
      ) : (
        <FeedbackMessage
          feedback={game.feedback}
          label="Feedback"
          className="flex min-h-14 items-center text-center"
          messageClassName={() => "rounded-full bg-sky-100 px-4 py-1 font-medium text-sky-950"}
        />
      )}
      <Grid
        ref={focusTargets.grid}
        puzzle={puzzle}
        board={game.board}
        clashes={game.clashes}
        selected={game.selected}
        locked={!isHydrated || phase !== "playing"}
        onSelect={game.select}
      />
      {phase === "playing" && (
        <NumberPad
          notesMode={game.notesMode}
          canUndo={canUndo(game.board)}
          disabled={!isHydrated}
          onDigit={game.enterDigit}
          onToggleNotes={game.toggleNotesMode}
          onClear={game.clear}
          onUndo={game.undo}
        />
      )}
      {phase === "out-of-moves" && <MoveLimitNotice ref={focusTargets.moveLimit} />}
      {share && <ShareButton result={share} url={puzzleUrl} />}
    </div>
  );
}

/**
 * On a physical keyboard: 1–9 fill in the selected cell, Backspace or Delete clears it and N toggles notes. The arrow
 * keys belong to the grid, which takes them while it has focus.
 */
function useSudokuKeyboard(game: ReturnType<typeof useSudokuGame>, enabled: boolean) {
  const digitKeys = Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => [String(digit), () => game.enterDigit(digit)]),
  );
  usePhysicalKeyboard(
    {
      otherKeys: { ...digitKeys, n: game.toggleNotesMode, N: game.toggleNotesMode },
      onBackspace: game.clear,
      onDelete: game.clear,
    },
    { enabled },
  );
}

/** What focus moves to as the play changes phase. */
function useFocusTargets() {
  return {
    resultHeading: useRef<HTMLHeadingElement>(null),
    grid: useRef<GridHandle>(null),
    moveLimit: useRef<HTMLParagraphElement>(null),
  };
}

export const sudokuBundle: GameBundle<"sudoku"> = {
  Game: SudokuGame,
  rules: sudokuRules,
  Rules: SudokuRules,
  PuzzleStatsDetail: SudokuPuzzleStats,
  summarizeOutcome,
};
