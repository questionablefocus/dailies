import { type ReactNode, useState } from "react";

import { GameButton } from "~/components/GameButton";
import { pluralise } from "~/components/numbers";
import { ShareButton } from "~/components/ShareButton";

import { isFinished, isOnPar, outcomeOf, type TargetOutcome } from "../../../games/target/outcome";
import { revealSolution, submitTry, type TargetProgress } from "../../../games/target/progress";
import type { TargetPuzzle } from "../../../games/target/puzzle";
import { shareText } from "../../../games/target/share";
import { OPERATORS, type Operator, playTry, type Step } from "../../../games/target/steps";
import { refusalMessage } from "./feedback";
import { OPERATOR_NAMES, OPERATOR_SYMBOLS, type Working, workThrough } from "./working";

export interface TargetGameProps {
  puzzle: TargetPuzzle;
  puzzleNumber: number;
  /** The player's recorded tries, owned by the page (which saves them). */
  progress: TargetProgress;
  /** Called with the new progress whenever a try is recorded or a solution revealed. */
  onProgress: (progress: TargetProgress) => void;
}

/** The two numbers and operator the player is picking for the next step. */
interface Picking {
  left?: number;
  operator?: Operator;
}

export function TargetGame({ puzzle, puzzleNumber, progress, onProgress }: TargetGameProps) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [picking, setPicking] = useState<Picking>({});
  const [message, setMessage] = useState<{ text: string; count: number }>();
  const outcome = outcomeOf(puzzle, progress);
  const working = workThrough(puzzle, steps);

  function say(text: string) {
    setMessage((current) => ({ text, count: (current?.count ?? 0) + 1 }));
  }

  function changeTry(next: Step[]) {
    setSteps(next);
    setPicking({});
  }

  function record(tryToRecord: Step[]) {
    const submission = submitTry(puzzle, progress, tryToRecord);
    if (!submission.accepted) {
      say(refusalMessage(submission));
      return;
    }
    changeTry([]);
    const { value, reachedTarget } = submission.result;
    say(reachedTarget ? "Solved!" : `Banked ${value}: ${Math.abs(value - puzzle.target)} away`);
    onProgress(submission.progress);
  }

  function pickNumber(id: number) {
    const { left, operator } = picking;
    if (left === id) {
      setPicking({});
      return;
    }
    if (left === undefined || operator === undefined) {
      setPicking({ left: id });
      return;
    }
    const next = [...steps, { left, operator, right: id }];
    const played = playTry(puzzle, next);
    if (!played.accepted) {
      setPicking({});
      say(refusalMessage(played));
      return;
    }
    if (played.result.reachedTarget) record(next);
    else changeTry(next);
  }

  function reveal() {
    const revealed = revealSolution(puzzle, progress);
    if (revealed.accepted) onProgress(revealed.progress);
  }

  const share = shareText(puzzleNumber, outcome);

  return (
    <div className="space-y-6">
      <TargetHeader puzzle={puzzle} progress={progress} outcome={outcome} />
      {isFinished(outcome) ? (
        <ResultPanel puzzle={puzzle} progress={progress} outcome={outcome} />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <output aria-label="Feedback" aria-live="polite" className="flex min-h-9 items-center text-center">
            {message?.text && (
              <p key={message.count} className="rounded-full bg-indigo-100 px-4 py-1 font-medium text-indigo-900">
                {message.text}
              </p>
            )}
          </output>
          <WorkingLines label="This try" working={working} />
          <NumberTiles working={working} picked={picking.left} onPick={pickNumber} />
          <OperatorKeys
            picked={picking.operator}
            disabled={picking.left === undefined}
            onPick={(operator) => setPicking((current) => ({ ...current, operator }))}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <ControlButton onClick={() => changeTry(steps.slice(0, -1))} disabled={steps.length === 0}>
              Undo
            </ControlButton>
            <ControlButton onClick={() => changeTry([])} disabled={steps.length === 0}>
              Reset
            </ControlButton>
            <ControlButton onClick={() => record(steps)} disabled={steps.length === 0} primary>
              Bank closest
            </ControlButton>
          </div>
          <RevealButton onReveal={reveal} />
        </div>
      )}
      {share && <ShareButton text={share} />}
    </div>
  );
}

function TargetHeader({
  puzzle,
  progress,
  outcome,
}: {
  puzzle: TargetPuzzle;
  progress: TargetProgress;
  outcome: TargetOutcome;
}) {
  const closest = workThrough(puzzle, progress.tries.at(-1) ?? []).latest?.value;
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-sm text-stone-600">Make</p>
      <p aria-label="Target" className="text-5xl font-bold text-indigo-800 tabular-nums">
        {puzzle.target}
      </p>
      <p className="text-sm text-stone-600">
        {`Par ${puzzle.par}`}
        {!outcome.solved && closest !== undefined && ` · Closest so far ${closest} (${outcome.closestAway} away)`}
      </p>
    </div>
  );
}

function ResultPanel({
  puzzle,
  progress,
  outcome,
}: {
  puzzle: TargetPuzzle;
  progress: TargetProgress;
  outcome: TargetOutcome;
}) {
  if (outcome.solved) {
    return (
      <section aria-label="Result" className="space-y-3 rounded-lg bg-indigo-50 p-4 text-indigo-950">
        <p className="text-xl font-bold">{isOnPar(outcome) ? "Solved, on par!" : "Solved!"}</p>
        <p>
          {`In ${pluralise(outcome.tries, "try", "tries")} with ${pluralise(outcome.numbersUsed, "number")}`}
          {isOnPar(outcome) ? "." : `: par is ${outcome.par}.`}
        </p>
        <WorkingLines label="Your solution" working={workThrough(puzzle, progress.tries.at(-1) ?? [])} />
      </section>
    );
  }
  return (
    <section aria-label="Result" className="space-y-3 rounded-lg bg-stone-100 p-4 text-stone-900">
      <p className="text-xl font-bold">Revealed</p>
      <p>{`One way to make ${puzzle.target} with ${pluralise(puzzle.par, "number")}:`}</p>
      <WorkingLines label="A solution" working={workThrough(puzzle, puzzle.solution)} />
    </section>
  );
}

function WorkingLines({ label, working }: { label: string; working: Working }) {
  if (working.lines.length === 0) return null;
  return (
    <ol aria-label={label} className="space-y-1 text-center text-lg tabular-nums">
      {working.lines.map((line) => (
        <li key={line.made.id}>{line.text}</li>
      ))}
    </ol>
  );
}

function NumberTiles({
  working,
  picked,
  onPick,
}: {
  working: Working;
  picked: number | undefined;
  onPick: (id: number) => void;
}) {
  return (
    <ul aria-label="Numbers" className="grid grid-cols-3 gap-3">
      {working.available.map((number) => (
        <li key={number.id}>
          <GameButton
            aria-pressed={picked === number.id}
            onClick={() => onPick(number.id)}
            className={`h-16 w-20 rounded-lg text-2xl font-bold tabular-nums shadow-sm ${
              picked === number.id
                ? "bg-indigo-700 text-white"
                : number.id === working.latest?.id
                  ? "border-2 border-indigo-700 bg-white text-indigo-900"
                  : "bg-indigo-100 text-indigo-950"
            }`}
          >
            {number.value}
          </GameButton>
        </li>
      ))}
    </ul>
  );
}

function OperatorKeys({
  picked,
  disabled,
  onPick,
}: {
  picked: Operator | undefined;
  disabled: boolean;
  onPick: (operator: Operator) => void;
}) {
  return (
    <fieldset aria-label="Operators" className="flex gap-3">
      {OPERATORS.map((operator) => (
        <GameButton
          key={operator}
          aria-label={OPERATOR_NAMES[operator]}
          aria-pressed={picked === operator}
          disabled={disabled}
          onClick={() => onPick(operator)}
          className={`h-14 w-14 rounded-full text-2xl font-bold disabled:opacity-40 ${
            picked === operator ? "bg-indigo-700 text-white" : "border-2 border-stone-300 bg-white text-stone-800"
          }`}
        >
          {OPERATOR_SYMBOLS[operator]}
        </GameButton>
      ))}
    </fieldset>
  );
}

/** Revealing finishes the puzzle unsolved, so it asks once more first. */
function RevealButton({ onReveal }: { onReveal: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <GameButton onClick={() => setConfirming(true)} className="text-sm text-stone-600 underline">
        Reveal a solution
      </GameButton>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span>Give up and see a solution?</span>
      <ControlButton onClick={onReveal}>Reveal</ControlButton>
      <ControlButton onClick={() => setConfirming(false)}>Keep trying</ControlButton>
    </div>
  );
}

function ControlButton({
  onClick,
  disabled = false,
  primary = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: ReactNode;
}) {
  return (
    <GameButton
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full border-2 px-5 py-2 font-medium disabled:opacity-40 ${
        primary ? "border-indigo-700 bg-indigo-700 text-white" : "border-stone-300 bg-white text-stone-800"
      }`}
    >
      {children}
    </GameButton>
  );
}
