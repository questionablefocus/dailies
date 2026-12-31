import { useRef } from "react";

import { LivesGamePage } from "~/components/LivesGamePage";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";

import type { SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { shareText } from "../../../games/sum-strike/share";
import { Grid, type GridHandle } from "./Grid";
import { ModeToggle } from "./ModeToggle";
import { sumStrikeLook } from "./ui";
import { useSumStrikeGame } from "./useSumStrikeGame";

export interface SumStrikeGameProps {
  puzzle: SumStrikePuzzle;
  puzzleNumber: number;
  /** The puzzle's permalink, shared with the result. */
  puzzleUrl: string;
  /** The player's move log, owned by the page (which saves it). */
  progress: SumStrikeProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SumStrikeProgress) => void;
}

export function SumStrikeGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: SumStrikeGameProps) {
  const game = useSumStrikeGame({ puzzle, progress, onProgress });
  const { phase } = game;
  const grid = useRef<GridHandle>(null);

  // On a physical keyboard: X switches to striking out and O to circling; arrow keys move between cells, and Enter or
  // Space taps the focused one.
  const toStrike = () => game.setMode("strike");
  const toCircle = () => game.setMode("circle");
  usePhysicalKeyboard(
    { otherKeys: { x: toStrike, X: toStrike, o: toCircle, O: toCircle } },
    { enabled: phase === "playing" },
  );

  return (
    <LivesGamePage
      look={sumStrikeLook}
      phase={phase}
      outcome={game.outcome}
      feedback={game.feedback}
      share={shareText(puzzleNumber, game.outcome)}
      puzzleUrl={puzzleUrl}
      onRestart={game.restart}
      boardFocus={grid}
      board={
        <Grid
          ref={grid}
          puzzle={puzzle}
          board={game.board}
          lineSums={game.lineSums}
          locked={phase !== "playing"}
          onTap={game.tapCell}
        />
      }
      controls={<ModeToggle mode={game.mode} onChange={game.setMode} />}
    />
  );
}
