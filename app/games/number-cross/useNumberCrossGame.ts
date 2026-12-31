import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { bankWithUse, isFilled, isRuledOut, livesLeft, type Move } from "../../../games/number-cross/board";
import { outcomeOf } from "../../../games/number-cross/outcome";
import { boardOf, type NumberCrossProgress, phaseOf, submitMove } from "../../../games/number-cross/progress";
import { blankIndexOf, type Cell, type NumberCrossPuzzle } from "../../../games/number-cross/puzzle";
import { effectFeedback, type FeedbackKind, refusalFeedback, ruledOutMessage } from "./feedback";

export interface NumberCrossGameOptions {
  puzzle: NumberCrossPuzzle;
  /** The player's move log, owned by the page (which saves it). */
  progress: NumberCrossProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: NumberCrossProgress) => void;
}

/**
 * Game state for one Number Cross puzzle: the board the moves lead to, the chosen square, a bank number picked before
 * a square, digits typed on a keyboard, and feedback. A number goes in when the player has chosen both an empty square
 * and a number, in either order. Nothing is chosen at first, and a square stays chosen once its number is in (so the
 * next number tapped is picked, not placed), so a tap never places a number in a square the player didn't pick. Every
 * rule decision is delegated to `games/number-cross`.
 */
export function useNumberCrossGame({ puzzle, progress, onProgress }: NumberCrossGameOptions) {
  const [chosen, setChosen] = useState<Cell>();
  const [picked, setPicked] = useState<number>();
  const [typed, setTyped] = useState("");
  const { feedback, show, clear: clearFeedback } = useFeedback<FeedbackKind>();
  // Worked out once per progress: the rules remember the board each replay or move leads to.
  const board = boardOf(puzzle, progress);
  const bank = bankWithUse(puzzle, board);

  const isEmptyBlank = (cell: Cell | undefined): cell is Cell =>
    cell !== undefined && blankIndexOf(puzzle, cell) !== undefined && !isFilled(puzzle, board, cell);
  /** A number with an unused copy in the bank that isn't ruled out for the chosen square. */
  const isAvailable = (number: number) =>
    bank.some((entry) => entry.number === number && !entry.used) &&
    !(isEmptyBlank(chosen) && isRuledOut(puzzle, board, chosen, number));

  function makeMove(move: Move, number = 0) {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      show(refusalFeedback(submission.reason, number).message, "plain");
      return;
    }
    const effect = effectFeedback(submission.effect, number, livesLeft(submission.board.mistakes));
    if (effect) show(effect.message, effect.kind);
    else clearFeedback();
    onProgress(submission.progress);
  }

  /** Places a number in a square, unless it's already ruled out there, which is refused without costing a life. */
  function place(cell: Cell, number: number) {
    setPicked(undefined);
    setTyped("");
    if (isRuledOut(puzzle, board, cell, number)) show(ruledOutMessage(number), "plain");
    else makeMove({ action: "place", cell, number }, number);
  }

  /** Chooses a square without placing anything: focus or arrow keys moving onto it. */
  function moveTo(cell: Cell) {
    setChosen(cell);
    setTyped("");
  }

  /** Chooses a square by tapping it, placing a picked number if it's empty. */
  function choose(cell: Cell) {
    setChosen(cell);
    setTyped("");
    if (picked === undefined) return;
    if (isEmptyBlank(cell)) place(cell, picked);
    else {
      const reason = blankIndexOf(puzzle, cell) === undefined ? "not_a_blank" : "cell_filled";
      show(refusalFeedback(reason, picked).message, "plain");
    }
  }

  /**
   * A tap (or Enter) on a square: Enter on the chosen square with digits typed places them, since Enter presses the
   * focused square; otherwise it chooses the square.
   */
  function tapCell(cell: Cell) {
    const sameCell = chosen !== undefined && chosen[0] === cell[0] && chosen[1] === cell[1];
    if (sameCell && typed !== "") enterTyped();
    else choose(cell);
  }

  /** A bank number: placed in the chosen empty square, or picked (or unpicked) to place in the next square tapped. */
  function pick(number: number) {
    setTyped("");
    if (isEmptyBlank(chosen)) place(chosen, number);
    else setPicked((already) => (already === number ? undefined : number));
  }

  /** A digit typed for the chosen empty square, kept while some available number starts with what's typed. */
  function typeDigit(digit: string) {
    if (!isEmptyBlank(chosen)) {
      show("Choose an empty square first.", "plain");
      return;
    }
    const next = typed.length < 2 ? typed + digit : digit;
    if (bank.some(({ number }) => isAvailable(number) && String(number).startsWith(next))) setTyped(next);
    else {
      setTyped("");
      show(`No number left to place here starts with ${next}.`, "plain");
    }
  }

  /** Places the typed number in the chosen square; typing alone never does, so one wrong key can't cost a life. */
  function enterTyped() {
    if (typed === "" || !isEmptyBlank(chosen)) return;
    const number = Number(typed);
    if (isAvailable(number)) place(chosen, number);
    else show(`Keep typing: no ${number} left to place here.`, "plain");
  }

  return {
    board,
    bank,
    outcome: outcomeOf(puzzle, progress),
    phase: phaseOf(puzzle, progress),
    livesLeft: livesLeft(board.mistakes),
    chosen,
    picked,
    typed,
    feedback,
    moveTo,
    tapCell,
    pick,
    typeDigit,
    enterTyped,
    dropTypedDigit: () => setTyped((digits) => digits.slice(0, -1)),
    restart: () => makeMove({ action: "restart" }),
  };
}
