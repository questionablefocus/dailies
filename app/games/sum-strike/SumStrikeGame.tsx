import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import { outcomeOf } from "../../../games/sum-strike/outcome";
import type { SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { shareText } from "../../../games/sum-strike/share";
import { Grid } from "./Grid";
import { Lives } from "./Lives";
import { ModeToggle } from "./ModeToggle";
import { ResultPanel } from "./ResultPanel";
import { strikeoutTheme } from "./theme";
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
  const outcome = outcomeOf(puzzle, progress);
  const outOfLives = game.livesLeft === 0;
  const share = shareText(puzzleNumber, outcome);

  // On a physical keyboard: X switches to striking out and O to circling; arrow keys move between cells, and Enter or
  // Space taps the focused one.
  usePhysicalKeyboard(
    {
      onLetter: (letter) => {
        if (letter === "x") game.setMode("strike");
        if (letter === "o") game.setMode("circle");
      },
    },
    { enabled: !outcome.solved },
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {outcome.solved ? (
        <ResultPanel outcome={outcome} livesLeft={game.livesLeft} />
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
        puzzle={puzzle}
        board={game.board}
        rowSums={game.rowSums}
        columnSums={game.columnSums}
        locked={outcome.solved || outOfLives}
        onTap={game.tapCell}
      />
      {!outcome.solved &&
        (outOfLives ? (
          <ControlButton theme={strikeoutTheme} onClick={game.restart} primary>
            Restart
          </ControlButton>
        ) : (
          <ModeToggle mode={game.mode} onChange={game.setMode} />
        ))}
      {share && <ShareButton text={share} />}
    </div>
  );
}
