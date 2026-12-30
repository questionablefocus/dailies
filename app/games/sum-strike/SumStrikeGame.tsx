import { useEffect, useRef } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import type { SumStrikePhase, SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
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
  /** The puzzle's permalink, which ends the share text. */
  puzzleUrl: string;
  /** The player's move log, owned by the page (which saves it). */
  progress: SumStrikeProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SumStrikeProgress) => void;
}

export function SumStrikeGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: SumStrikeGameProps) {
  const game = useSumStrikeGame({ puzzle, progress, onProgress });
  const { phase, outcome } = game;
  const share = shareText(puzzleNumber, outcome, puzzleUrl);
  const focusTargets = useFocusOnPhaseChange(phase);

  // On a physical keyboard: X switches to striking out and O to circling; arrow keys move between cells, and Enter or
  // Space taps the focused one.
  const toStrike = () => game.setMode("strike");
  const toCircle = () => game.setMode("circle");
  usePhysicalKeyboard(
    { otherKeys: { x: toStrike, X: toStrike, o: toCircle, O: toCircle } },
    { enabled: phase === "playing" },
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {phase === "solved" ? (
        <ResultPanel outcome={outcome} headingRef={focusTargets.resultHeading} />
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
        ref={focusTargets.grid}
        puzzle={puzzle}
        board={game.board}
        lineSums={game.lineSums}
        locked={phase !== "playing"}
        onTap={game.tapCell}
      />
      {phase === "playing" && <ModeToggle mode={game.mode} onChange={game.setMode} />}
      {phase === "out-of-lives" && (
        <ControlButton ref={focusTargets.restart} theme={sumStrikeUi.theme} onClick={game.restart} primary>
          Restart
        </ControlButton>
      )}
      {phase === "out-of-moves" && (
        <p ref={focusTargets.moveLimit} tabIndex={-1} className="text-center text-stone-700 outline-none">
          {MOVE_LIMIT_MESSAGE}.
        </p>
      )}
      {share && <ShareButton text={share} url={puzzleUrl} />}
    </div>
  );
}

/**
 * Moves focus as the play changes phase, since what had it may be disabled or gone: to the result heading on a solve
 * (so it is announced), to Restart when lives run out, back to the grid after a restart, and to the move-limit message
 * at the cap. Nothing moves on the first render, so a reloaded puzzle keeps focus where the browser put it.
 */
function useFocusOnPhaseChange(phase: SumStrikePhase) {
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const restart = useRef<HTMLButtonElement>(null);
  const grid = useRef<GridHandle>(null);
  const moveLimit = useRef<HTMLParagraphElement>(null);
  const shownPhase = useRef(phase);

  useEffect(() => {
    if (shownPhase.current === phase) return;
    shownPhase.current = phase;
    const target = { solved: resultHeading, "out-of-lives": restart, playing: grid, "out-of-moves": moveLimit }[phase];
    target.current?.focus();
  }, [phase]);

  return { resultHeading, restart, grid, moveLimit };
}
