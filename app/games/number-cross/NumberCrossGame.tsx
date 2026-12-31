import { useRef } from "react";

import { LivesGamePage } from "~/components/LivesGamePage";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import type { GridHandle } from "~/components/roving-grid";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { numberCrossRules } from "../../../games/number-cross";
import { shareText, sizeName } from "../../../games/number-cross/share";
import { summarizeOutcome } from "../../../games/number-cross/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { Bank } from "./Bank";
import { Grid } from "./Grid";
import { NumberCrossPuzzleStats } from "./PuzzleStats";
import { NumberCrossRules } from "./Rules";
import { numberCrossLook, numberCrossUi } from "./ui";
import { useNumberCrossGame } from "./useNumberCrossGame";

export function NumberCrossGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"number-cross">) {
  const game = useNumberCrossGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  const { phase } = game;
  const grid = useRef<GridHandle>(null);
  useNumberCrossKeyboard(game, phase === "playing");

  return (
    <LivesGamePage
      look={numberCrossLook}
      phase={phase}
      outcome={game.outcome}
      feedback={game.feedback}
      share={shareText(puzzleNumber, game.outcome)}
      puzzleUrl={puzzleUrl}
      onRestart={game.restart}
      boardFocus={grid}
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
          locked={!isHydrated || phase !== "playing"}
          onFocusCell={game.moveTo}
          onTapCell={game.tapCell}
          onFocusLeave={game.forgetTyped}
        />
      }
      controls={<Bank bank={game.bank} picked={game.picked} disabled={!isHydrated} onPick={game.pick} />}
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

export const numberCrossBundle: GameBundle<"number-cross"> = {
  Game: NumberCrossGame,
  rules: numberCrossRules,
  Rules: NumberCrossRules,
  PuzzleStatsDetail: NumberCrossPuzzleStats,
  summarizeOutcome,
};
