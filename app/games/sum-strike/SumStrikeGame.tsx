import { useRef } from "react";

import { LivesGamePage } from "~/components/LivesGamePage";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import type { GridHandle } from "~/components/roving-grid";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { sumStrikeRules } from "../../../games/sum-strike";
import { shareText } from "../../../games/sum-strike/share";
import { summarizeOutcome } from "../../../games/sum-strike/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { Grid } from "./Grid";
import { ModeToggle } from "./ModeToggle";
import { SumStrikePuzzleStats } from "./PuzzleStats";
import { SumStrikeRules } from "./Rules";
import { sumStrikeLook } from "./ui";
import { useSumStrikeGame } from "./useSumStrikeGame";

export function SumStrikeGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"sum-strike">) {
  const game = useSumStrikeGame({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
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
          locked={!isHydrated || phase !== "playing"}
          solved={phase === "solved"}
          onTap={game.tapCell}
        />
      }
      controls={<ModeToggle mode={game.mode} disabled={!isHydrated} onChange={game.setMode} />}
    />
  );
}

export const sumStrikeBundle: GameBundle<"sum-strike"> = {
  Game: SumStrikeGame,
  rules: sumStrikeRules,
  Rules: SumStrikeRules,
  PuzzleStatsDetail: SumStrikePuzzleStats,
  summarizeOutcome,
};
