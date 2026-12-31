import { useRef } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { useFocusOnPhaseChange } from "~/components/focus-on-phase-change";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { targetRules } from "../../../games/target";
import { isFinished, outcomeOf } from "../../../games/target/outcome";
import type { PublicTargetPuzzle } from "../../../games/target/puzzle";
import { shareText } from "../../../games/target/share";
import { OPERATORS, workThrough } from "../../../games/target/steps";
import { summarizeOutcome } from "../../../games/target/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { NumberTiles } from "./NumberTiles";
import { OperatorKeys } from "./OperatorKeys";
import { TargetPuzzleStats } from "./PuzzleStats";
import { ResultPanel } from "./ResultPanel";
import { TargetRules } from "./Rules";
import { targetUi } from "./ui";
import { useTargetTry } from "./useTargetTry";
import { WorkingLines } from "./WorkingLines";

export function TargetGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"target">) {
  const game = useTargetTry({ puzzle, progress, onProgress });
  const isHydrated = useIsHydrated();
  const outcome = outcomeOf(puzzle, progress);
  const share = shareText(puzzleNumber, outcome);
  const { picking } = game;
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const noFocusTarget = useRef<null>(null);

  useFocusOnPhaseChange(outcome.solved ? "solved" : "playing", {
    solved: resultHeading,
    playing: noFocusTarget,
  });

  // On a physical keyboard: Backspace cancels the pick or undoes, and + - * / pick the operator.
  usePhysicalKeyboard(
    {
      onBackspace: game.cancelPickOrUndo,
      otherKeys: Object.fromEntries(OPERATORS.map((operator) => [operator, () => game.pickOperator(operator)])),
    },
    { enabled: !isFinished(outcome) },
  );

  return (
    <div className="space-y-6">
      <TargetHeader puzzle={puzzle} />
      {outcome.solved ? (
        <ResultPanel outcome={outcome} solution={workThrough(puzzle, progress.steps)} headingRef={resultHeading} />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <FeedbackMessage
            feedback={game.feedback}
            label="Feedback"
            className="flex min-h-9 items-center text-center"
            messageClassName={() => "rounded-full bg-indigo-100 px-4 py-1 font-medium text-indigo-900"}
          />
          <WorkingLines label="This try" record={game.record} />
          <FeedbackMessage feedback={game.announcement} label="Latest step" className="sr-only" />
          <NumberTiles
            record={game.record}
            picked={picking.stage === "first" ? undefined : picking.left}
            disabled={!isHydrated}
            onPick={game.pickNumber}
          />
          <OperatorKeys
            picked={picking.stage === "second" ? picking.operator : undefined}
            disabled={!isHydrated || picking.stage === "first"}
            onPick={game.pickOperator}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <ControlButton theme={targetUi.theme} onClick={game.undo} disabled={!isHydrated || !game.hasSteps}>
              Undo
            </ControlButton>
            <ControlButton theme={targetUi.theme} onClick={game.reset} disabled={!isHydrated || !game.hasSteps}>
              Reset
            </ControlButton>
          </div>
        </div>
      )}
      {share && <ShareButton result={share} url={puzzleUrl} />}
    </div>
  );
}

/** The target and its par. */
function TargetHeader({ puzzle }: { puzzle: PublicTargetPuzzle }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-sm text-stone-600">Make</p>
      <p className="text-5xl font-bold text-indigo-800 tabular-nums">{puzzle.target}</p>
      <p className="text-sm text-stone-600">{`Par ${puzzle.par}`}</p>
    </div>
  );
}

export const targetBundle: GameBundle<"target"> = {
  Game: TargetGame,
  rules: targetRules,
  Rules: TargetRules,
  PuzzleStatsDetail: TargetPuzzleStats,
  summarizeOutcome,
};
