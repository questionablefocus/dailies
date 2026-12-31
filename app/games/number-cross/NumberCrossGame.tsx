import { useRef } from "react";

import { LivesGame } from "~/components/LivesGame";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";

import type { NumberCrossProgress } from "../../../games/number-cross/progress";
import type { NumberCrossPuzzle } from "../../../games/number-cross/puzzle";
import { shareText, sizeName } from "../../../games/number-cross/share";
import { Bank } from "./Bank";
import { Grid, type GridHandle } from "./Grid";
import { numberCrossLook, numberCrossUi } from "./ui";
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
  const { phase } = game;
  const grid = useRef<GridHandle>(null);
  useNumberCrossKeyboard(game, phase === "playing");

  return (
    <LivesGame
      look={numberCrossLook}
      phase={phase}
      outcome={game.outcome}
      feedback={game.feedback}
      share={shareText(puzzleNumber, game.outcome)}
      puzzleUrl={puzzleUrl}
      onRestart={game.restart}
      boardFocus={grid}
      className="@container flex w-full flex-col items-center gap-4"
      above={
        <p className={`rounded-full px-3 py-0.5 text-sm font-medium ${numberCrossUi.theme.soft}`}>
          {sizeName(puzzle.size)}
        </p>
      }
      board={
        <Grid
          ref={grid}
          puzzle={puzzle}
          board={game.board}
          chosen={game.chosen}
          typed={game.typed}
          locked={phase !== "playing"}
          onFocusCell={game.moveTo}
          onTapCell={game.tapCell}
          onFocusLeave={game.forgetTyped}
        />
      }
      controls={<Bank bank={game.bank} picked={game.picked} onPick={game.pick} />}
    />
  );
}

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
