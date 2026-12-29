import { useState } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage } from "~/components/feedback";
import { GameButton } from "~/components/GameButton";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import { isFinished, outcomeOf, type TargetOutcome } from "../../../games/target/outcome";
import { revealSolution, type TargetProgress } from "../../../games/target/progress";
import type { TargetPuzzle } from "../../../games/target/puzzle";
import { shareText } from "../../../games/target/share";
import { OPERATORS, type TryRecord, workThrough } from "../../../games/target/steps";
import { NumberTiles } from "./NumberTiles";
import { OperatorKeys } from "./OperatorKeys";
import { ResultPanel } from "./ResultPanel";
import { targetUi } from "./ui";
import { useTargetTry } from "./useTargetTry";
import { lineOf } from "./working";
import { WorkingLines } from "./WorkingLines";

export interface TargetGameProps {
  puzzle: TargetPuzzle;
  puzzleNumber: number;
  /** The player's recorded tries, owned by the page (which saves them). */
  progress: TargetProgress;
  /** Called with the new progress whenever a try is recorded or a solution revealed. */
  onProgress: (progress: TargetProgress) => void;
}

export function TargetGame({ puzzle, puzzleNumber, progress, onProgress }: TargetGameProps) {
  const game = useTargetTry({ puzzle, progress, onProgress });
  const outcome = outcomeOf(puzzle, progress);
  const lastTry = workThrough(puzzle, progress.tries.at(-1) ?? []);
  const share = shareText(puzzleNumber, outcome);
  const latestStep = game.record.steps.at(-1);
  const { picking } = game;

  // On a physical keyboard: Backspace cancels the pick or undoes, Enter banks, and + - * / pick the operator.
  usePhysicalKeyboard(
    {
      onBackspace: game.cancelPickOrUndo,
      onEnter: game.bank,
      otherKeys: Object.fromEntries(OPERATORS.map((operator) => [operator, () => game.pickOperator(operator)])),
    },
    { enabled: !isFinished(outcome) },
  );

  function reveal() {
    const revealed = revealSolution(puzzle, progress);
    if (revealed.accepted) onProgress(revealed.progress);
  }

  return (
    <div className="space-y-6">
      <TargetHeader puzzle={puzzle} outcome={outcome} lastTry={lastTry} />
      {isFinished(outcome) ? (
        <ResultPanel puzzle={puzzle} outcome={outcome} lastTry={lastTry} />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <FeedbackMessage
            feedback={game.feedback}
            label="Feedback"
            className="flex min-h-9 items-center text-center"
            messageClassName={() => "rounded-full bg-indigo-100 px-4 py-1 font-medium text-indigo-900"}
          />
          <WorkingLines label="This try" record={game.record} />
          <p aria-live="polite" className="sr-only">
            {latestStep ? lineOf(latestStep) : ""}
          </p>
          <NumberTiles
            record={game.record}
            picked={picking.stage === "first" ? undefined : picking.left}
            onPick={game.pickNumber}
          />
          <OperatorKeys
            picked={picking.stage === "second" ? picking.operator : undefined}
            disabled={picking.stage === "first"}
            onPick={game.pickOperator}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <ControlButton theme={targetUi.theme} onClick={game.undo} disabled={!game.hasSteps}>
              Undo
            </ControlButton>
            <ControlButton theme={targetUi.theme} onClick={game.reset} disabled={!game.hasSteps}>
              Reset
            </ControlButton>
            <ControlButton theme={targetUi.theme} onClick={game.bank} disabled={!game.hasSteps} primary>
              Bank result
            </ControlButton>
          </div>
          <RevealButton onReveal={reveal} />
        </div>
      )}
      {share && <ShareButton text={share} />}
    </div>
  );
}

/** The target and its par, and the closest try so far until it's solved. */
function TargetHeader({
  puzzle,
  outcome,
  lastTry,
}: {
  puzzle: TargetPuzzle;
  outcome: TargetOutcome;
  lastTry: TryRecord;
}) {
  const closest = lastTry.steps.at(-1)?.made.value;
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-sm text-stone-600">Make</p>
      <p className="text-5xl font-bold text-indigo-800 tabular-nums">{puzzle.target}</p>
      <p className="text-sm text-stone-600">
        {`Par ${puzzle.par}`}
        {!outcome.solved && closest !== undefined && ` · Closest so far ${closest} (${outcome.closestAway} away)`}
      </p>
    </div>
  );
}

/** Revealing finishes the puzzle unsolved, so it asks the player to confirm first. */
function RevealButton({ onReveal }: { onReveal: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <GameButton onClick={() => setConfirming(true)} className="min-h-11 px-3 text-sm text-stone-600 underline">
        Reveal a solution
      </GameButton>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span>Give up and see a solution?</span>
      <ControlButton theme={targetUi.theme} onClick={onReveal}>
        Reveal
      </ControlButton>
      <ControlButton theme={targetUi.theme} onClick={() => setConfirming(false)}>
        Keep trying
      </ControlButton>
    </div>
  );
}
