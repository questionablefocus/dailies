import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { outcomeOf } from "../../../games/target/outcome";
import { progressAfterStep, type TargetProgress } from "../../../games/target/progress";
import type { PublicTargetPuzzle } from "../../../games/target/puzzle";
import { applyStep, type Operator, type Step, workThrough } from "../../../games/target/steps";
import { refusalMessage } from "./feedback";
import { lineOf } from "./working";

/** Where the player is in picking the next step: its first number, then an operator, then its second number. */
export type Picking =
  | { stage: "first" }
  | { stage: "operator"; left: number }
  | { stage: "second"; left: number; operator: Operator };

const PICK_FIRST: Picking = { stage: "first" };

export interface TargetTryOptions {
  puzzle: PublicTargetPuzzle;
  /** The player's progress, owned by the page (which saves it). */
  progress: TargetProgress;
  /** Called with the new progress when the player makes their first step, and when a step makes the target. */
  onProgress: (progress: TargetProgress) => void;
}

/**
 * The try in progress on a Target puzzle: its steps, the step being picked and feedback. Undo and Reset change only
 * this try, which isn't saved. The first step starts the play, and a step that makes the target solves it. Every rule
 * decision is delegated to `games/target`.
 */
export function useTargetTry({ puzzle, progress, onProgress }: TargetTryOptions) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [picking, setPicking] = useState<Picking>(PICK_FIRST);
  /**
   * The step just made, read out to screen readers, even when it reads the same as the one before. Undo and Reset clear
   * it, so nothing old is announced as new.
   */
  const announcer = useFeedback();
  const { feedback, show } = useFeedback();
  const record = workThrough(puzzle, steps);

  function changeTry(next: Step[]) {
    setSteps(next);
    setPicking(PICK_FIRST);
    announcer.clear();
  }

  function addStep(next: Step[]) {
    changeTry(next);
    const added = workThrough(puzzle, next).steps.at(-1);
    if (added) announcer.show(lineOf(added));
  }

  function undo() {
    changeTry(steps.slice(0, -1));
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
      show(refusalMessage(played.reason));
      return;
    }
    const next = [...steps, step];
    const nextProgress = progressAfterStep(puzzle, progress, next);
    if (outcomeOf(puzzle, nextProgress).solved) changeTry([]);
    else addStep(next);
    if (nextProgress !== progress) onProgress(nextProgress);
  }

  /** Backspace: cancels the step being picked, if any, otherwise undoes the last step. */
  function cancelPickOrUndo() {
    if (picking.stage === "first") undo();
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
    announcement: announcer.feedback,
    hasSteps: steps.length > 0,
    pickNumber,
    pickOperator,
    undo,
    cancelPickOrUndo,
    reset: () => changeTry([]),
  };
}
