import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { submitTry, type TargetProgress } from "../../../games/target/progress";
import type { TargetPuzzle } from "../../../games/target/puzzle";
import { applyStep, type Operator, type Step, workThrough } from "../../../games/target/steps";
import { refusalMessage } from "./feedback";

/** Where the player is in picking the next step: its first number, then an operator, then its second number. */
export type Picking =
  | { stage: "first" }
  | { stage: "operator"; left: number }
  | { stage: "second"; left: number; operator: Operator };

const PICK_FIRST: Picking = { stage: "first" };

export interface TargetTryOptions {
  puzzle: TargetPuzzle;
  /** The player's recorded tries, owned by the page (which saves them). */
  progress: TargetProgress;
  /** Called with the new progress whenever a try is recorded. */
  onProgress: (progress: TargetProgress) => void;
}

/**
 * The try in progress on a Target puzzle: its steps, the step being picked and feedback. Undo and Reset change only
 * this try, which isn't saved; a step that makes the target, or Bank result, records it. Every rule decision is
 * delegated to `games/target`.
 */
export function useTargetTry({ puzzle, progress, onProgress }: TargetTryOptions) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [picking, setPicking] = useState<Picking>(PICK_FIRST);
  const { feedback, show } = useFeedback();
  const record = workThrough(puzzle, steps);

  function changeTry(next: Step[]) {
    setSteps(next);
    setPicking(PICK_FIRST);
  }

  function recordTry(tryToRecord: Step[]) {
    const submission = submitTry(puzzle, progress, tryToRecord);
    if (!submission.accepted) {
      show(refusalMessage(submission));
      return;
    }
    changeTry([]);
    const { value, reachedTarget } = submission.result;
    if (!reachedTarget) show(`Banked ${value}: ${Math.abs(value - puzzle.target)} away`);
    onProgress(submission.progress);
  }

  function pickNumber(id: number) {
    if (picking.stage !== "first" && picking.left === id) {
      setPicking(PICK_FIRST);
      return;
    }
    if (picking.stage !== "second") {
      setPicking({ stage: "operator", left: id });
      return;
    }
    const step = { left: picking.left, operator: picking.operator, right: id };
    const played = applyStep(record.tryInPlay, step);
    if (!played.accepted) {
      setPicking(PICK_FIRST);
      show(refusalMessage(played));
      return;
    }
    if (played.record.made.value === puzzle.target) recordTry([...steps, step]);
    else changeTry([...steps, step]);
  }

  /** Backspace: cancels the step being picked, if any, otherwise undoes the last step. */
  function cancelPickOrUndo() {
    if (picking.stage === "first") changeTry(steps.slice(0, -1));
    else setPicking(PICK_FIRST);
  }

  function pickOperator(operator: Operator) {
    if (picking.stage === "first") return;
    setPicking({ stage: "second", left: picking.left, operator });
  }

  return {
    record,
    picking,
    feedback,
    hasSteps: steps.length > 0,
    pickNumber,
    pickOperator,
    undo: () => changeTry(steps.slice(0, -1)),
    cancelPickOrUndo,
    reset: () => changeTry([]),
    bank: () => recordTry(steps),
  };
}
