import { useRef } from "react";
import { flushSync } from "react-dom";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import type { SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { Cell, SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { shareText } from "../../../games/sum-strike/share";
import { MOVE_LIMIT_MESSAGE } from "./feedback";
import { Grid, type GridHandle } from "./Grid";
import { Lives } from "./Lives";
import { ModeToggle } from "./ModeToggle";
import { ResultPanel } from "./ResultPanel";
import { sumStrikeUi } from "./ui";
import { useSumStrikeGame } from "./useSumStrikeGame";

export interface SumStrikeGameProps {
  puzzle: SumStrikePuzzle;
  puzzleNumber: number;
  /** The player's move log, owned by the page (which saves it). */
  progress: SumStrikeProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SumStrikeProgress) => void;
}

export function SumStrikeGame({ puzzle, puzzleNumber, progress, onProgress }: SumStrikeGameProps) {
  const game = useSumStrikeGame({ puzzle, progress, onProgress });
  const { phase, outcome } = game;
  const share = shareText(puzzleNumber, outcome);
  const gridRef = useRef<GridHandle>(null);
  const restartRef = useRef<HTMLButtonElement>(null);

  // On a physical keyboard: X switches to striking out and O to circling; arrow keys move between cells, and Enter or
  // Space taps the focused one.
  const toStrike = () => game.setMode("strike");
  const toCircle = () => game.setMode("circle");
  usePhysicalKeyboard(
    { otherKeys: { x: toStrike, X: toStrike, o: toCircle, O: toCircle } },
    { enabled: phase === "playing" },
  );

  /** A tap that loses the last life disables the grid, so focus moves to Restart, which has just appeared. */
  function tap(cell: Cell) {
    flushSync(() => game.tapCell(cell));
    restartRef.current?.focus();
  }

  /** Restart goes away once pressed, so focus moves back to the grid. */
  function restart() {
    flushSync(() => game.restart());
    gridRef.current?.focus();
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {phase === "solved" ? (
        <ResultPanel outcome={outcome} />
      ) : (
        <>
          <Lives left={game.livesLeft} />
          <FeedbackMessage
            feedback={game.feedback}
            label="Feedback"
            className="flex min-h-9 items-center text-center"
            messageClassName={() => "rounded-full bg-rose-100 px-4 py-1 font-medium text-rose-900"}
          />
        </>
      )}
      <Grid
        ref={gridRef}
        puzzle={puzzle}
        board={game.board}
        lineSums={game.lineSums}
        locked={phase !== "playing"}
        onTap={tap}
      />
      {phase === "playing" && <ModeToggle mode={game.mode} onChange={game.setMode} />}
      {phase === "out-of-lives" && (
        <ControlButton ref={restartRef} theme={sumStrikeUi.theme} onClick={restart} primary>
          Restart
        </ControlButton>
      )}
      {phase === "out-of-moves" && <p className="text-center text-stone-700">{MOVE_LIMIT_MESSAGE}.</p>}
      {share && <ShareButton text={share} />}
    </div>
  );
}
