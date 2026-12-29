import { useEffect, useRef } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import type { SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { shareText } from "../../../games/sum-strike/share";
import { Grid } from "./Grid";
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
  const { outcome } = game;
  const outOfLives = !outcome.solved && game.livesLeft === 0;
  const share = shareText(puzzleNumber, outcome);
  const { gridRef, restartRef } = useFocusAcrossRestart(outOfLives);

  // On a physical keyboard: X switches to striking out and O to circling; arrow keys move between cells, and Enter or
  // Space taps the focused one.
  usePhysicalKeyboard(
    { otherKeys: { x: () => game.setMode("strike"), o: () => game.setMode("circle") } },
    { enabled: !game.locked },
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {outcome.solved ? (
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
        locked={game.locked}
        onTap={game.tapCell}
      />
      {!outcome.solved &&
        (outOfLives ? (
          <ControlButton ref={restartRef} theme={sumStrikeUi.theme} onClick={game.restart} primary>
            Restart
          </ControlButton>
        ) : (
          <ModeToggle mode={game.mode} onChange={game.setMode} />
        ))}
      {share && <ShareButton text={share} />}
    </div>
  );
}

/**
 * The grid's cells are disabled once every life is lost, and Restart goes away once pressed, so a keyboard player's
 * focus would drop to the page. When the grid locks with focus in it (or lost), focus moves to Restart; after a
 * restart, it moves back to the grid.
 */
function useFocusAcrossRestart(outOfLives: boolean) {
  const gridRef = useRef<HTMLTableElement>(null);
  const restartRef = useRef<HTMLButtonElement>(null);
  const wasOutOfLives = useRef(outOfLives);

  useEffect(() => {
    if (wasOutOfLives.current === outOfLives) return;
    wasOutOfLives.current = outOfLives;
    const focused = document.activeElement;
    const focusLost = focused === null || focused === document.body;
    if (outOfLives && (focusLost || gridRef.current?.contains(focused))) restartRef.current?.focus();
    if (!outOfLives && focusLost) gridRef.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }, [outOfLives]);

  return { gridRef, restartRef };
}
