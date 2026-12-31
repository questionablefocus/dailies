import { useRef } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { useFocusOnPhaseChange } from "~/components/focus-on-phase-change";
import { Lives } from "~/components/Lives";
import { MoveLimitNotice } from "~/components/move-log";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import { isRuledOut } from "../../../games/number-cross/board";
import type { NumberCrossProgress } from "../../../games/number-cross/progress";
import type { NumberCrossPuzzle } from "../../../games/number-cross/puzzle";
import { shareText, sizeName } from "../../../games/number-cross/share";
import { Bank } from "./Bank";
import type { FeedbackKind } from "./feedback";
import { Grid, type GridHandle } from "./Grid";
import { ResultPanel } from "./ResultPanel";
import { numberCrossHearts, numberCrossUi } from "./ui";
import { useNumberCrossGame } from "./useNumberCrossGame";

export interface NumberCrossGameProps {
  puzzle: NumberCrossPuzzle;
  puzzleNumber: number;
  /** The puzzle's permalink, shared with the result. */
  puzzleUrl: string;
  /** The player's move log, owned by the page (which saves it). */
  progress: NumberCrossProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: NumberCrossProgress) => void;
}

export function NumberCrossGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: NumberCrossGameProps) {
  const game = useNumberCrossGame({ puzzle, progress, onProgress });
  const { phase, outcome, chosen } = game;
  const share = shareText(puzzleNumber, outcome);
  const focusTargets = useFocusTargets();
  // Focus goes to the result heading on a solve, to Restart when lives run out, back to the grid after a restart, and
  // to the move-limit notice at the cap.
  useFocusOnPhaseChange(phase, {
    solved: focusTargets.resultHeading,
    "out-of-lives": focusTargets.restart,
    playing: focusTargets.grid,
    "out-of-moves": focusTargets.moveLimit,
  });
  useNumberCrossKeyboard(game, phase === "playing");

  return (
    <div className="@container flex w-full flex-col items-center gap-4">
      <p className={`rounded-full px-3 py-0.5 text-sm font-medium ${numberCrossUi.theme.soft}`}>
        {sizeName(puzzle.size)}
      </p>
      {phase === "solved" ? (
        <ResultPanel outcome={outcome} headingRef={focusTargets.resultHeading} />
      ) : (
        <>
          <Lives left={game.livesLeft} heartClassName={numberCrossHearts} />
          <FeedbackMessage
            feedback={game.feedback}
            label="Feedback"
            className="flex min-h-14 items-center text-center"
            messageClassName={(kind) => `rounded-2xl px-4 py-1 font-medium ${kind ? FEEDBACK_STYLES[kind] : ""}`}
          />
        </>
      )}
      <Grid
        ref={focusTargets.grid}
        puzzle={puzzle}
        board={game.board}
        chosen={chosen}
        typed={game.typed}
        locked={phase !== "playing"}
        onFocusCell={game.moveTo}
        onTapCell={game.tapCell}
      />
      {phase === "playing" && (
        <Bank
          bank={game.bank}
          picked={game.picked}
          isRuledOutHere={(number) => chosen !== undefined && isRuledOut(puzzle, game.board, chosen, number)}
          onPick={game.pick}
        />
      )}
      {phase === "out-of-lives" && (
        <ControlButton ref={focusTargets.restart} theme={numberCrossUi.theme} onClick={game.restart} primary>
          Restart
        </ControlButton>
      )}
      {phase === "out-of-moves" && <MoveLimitNotice ref={focusTargets.moveLimit} />}
      {share && <ShareButton result={share} url={puzzleUrl} />}
    </div>
  );
}

/** A mistake gets a calm amber, not an alarming red; every other message is plain. */
const FEEDBACK_STYLES: Record<FeedbackKind, string> = {
  mistake: "bg-amber-100 text-amber-950",
  plain: "bg-stone-200 text-stone-800",
};

const DIGIT_KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * On a physical keyboard: digits type a number for the chosen square, Enter places it (typing alone never does) and
 * Backspace drops a digit. The arrow keys belong to the grid, which takes them while it has focus.
 */
function useNumberCrossKeyboard(game: ReturnType<typeof useNumberCrossGame>, enabled: boolean) {
  usePhysicalKeyboard(
    {
      otherKeys: Object.fromEntries(DIGIT_KEYS.map((digit) => [digit, () => game.typeDigit(digit)])),
      onEnter: game.enterTyped,
      onBackspace: game.dropTypedDigit,
    },
    { enabled },
  );
}

/** What focus moves to as the play changes phase. */
function useFocusTargets() {
  return {
    resultHeading: useRef<HTMLHeadingElement>(null),
    restart: useRef<HTMLButtonElement>(null),
    grid: useRef<GridHandle>(null),
    moveLimit: useRef<HTMLParagraphElement>(null),
  };
}
