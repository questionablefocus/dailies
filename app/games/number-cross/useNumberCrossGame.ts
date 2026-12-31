import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { bankWithUse, canTry, isFilled, isRuledOut, livesLeft, type Move } from "../../../games/number-cross/board";
import { outcomeOf } from "../../../games/number-cross/outcome";
import { boardOf, type NumberCrossProgress, phaseOf, submitMove } from "../../../games/number-cross/progress";
import { blankIndexOf, type Cell, type NumberCrossPuzzle } from "../../../games/number-cross/puzzle";
import { effectFeedback, type FeedbackKind, type NumberCrossFeedback, refusalFeedback } from "./feedback";

export interface NumberCrossGameOptions {
  puzzle: NumberCrossPuzzle;
  /** The player's move log, owned by the page (which saves it). */
  progress: NumberCrossProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: NumberCrossProgress) => void;
}

/** A copy of a number in the bank: whether it's placed, and whether it's ruled out for the chosen empty square. */
export interface BankEntry {
  number: number;
  used: boolean;
  ruledOut: boolean;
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
  const chosenEmptyBlank =
    chosen !== undefined && blankIndexOf(puzzle, chosen) !== undefined && !isFilled(puzzle, board, chosen)
      ? chosen
      : undefined;
  const bank: BankEntry[] = bankWithUse(puzzle, board).map(({ number, used }) => ({
    number,
    used,
    ruledOut: !used && chosenEmptyBlank !== undefined && isRuledOut(puzzle, board, chosenEmptyBlank, number),
  }));

  function showFeedback({ message, kind }: NumberCrossFeedback) {
    show(message, kind);
  }

  /** Submits a move, saying why if it's refused (which costs nothing). True if it was made. */
  function makeMove(move: Move): boolean {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      showFeedback(refusalFeedback(submission.reason, move));
      return false;
    }
    const effect = effectFeedback(submission.effect, move, livesLeft(submission.board.mistakes));
    if (effect) showFeedback(effect);
    else clearFeedback();
    onProgress(submission.progress);
    return true;
  }

  /** Tries a number in a square; a number ruled out there is refused by the rules, without costing a life. */
  function place(cell: Cell, number: number): boolean {
    setTyped("");
    return makeMove({ action: "place", cell, number });
  }

  /** Chooses a square without placing anything: focus or arrow keys moving onto it. */
  function moveTo(cell: Cell) {
    setChosen(cell);
    setTyped("");
  }

  /** Chooses a square by tapping it, trying a picked number there; the number stays picked if that's refused. */
  function choose(cell: Cell) {
    setChosen(cell);
    setTyped("");
    if (picked !== undefined && place(cell, picked)) setPicked(undefined);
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

  /** A bank number: tried in the chosen empty square, or picked (or unpicked) to try in the next square tapped. */
  function pick(number: number) {
    setTyped("");
    if (chosenEmptyBlank === undefined) {
      setPicked((already) => (already === number ? undefined : number));
      return;
    }
    setPicked(undefined);
    place(chosenEmptyBlank, number);
  }

  /** A digit typed for the chosen empty square, kept while some number that can be tried there starts with them. */
  function typeDigit(digit: string) {
    if (chosenEmptyBlank === undefined) {
      show("Choose an empty square first.", "plain");
      return;
    }
    const next = typed.length < 2 ? typed + digit : digit;
    const canStart = bank.some(
      ({ number }) => String(number).startsWith(next) && canTry(puzzle, board, chosenEmptyBlank, number),
    );
    if (canStart) setTyped(next);
    else {
      setTyped("");
      show(`No number left to place here starts with ${next}.`, "plain");
    }
  }

  /** Places the typed number in the chosen square; typing alone never does, so one wrong key can't cost a life. */
  function enterTyped() {
    if (typed === "" || chosenEmptyBlank === undefined) return;
    const number = Number(typed);
    if (canTry(puzzle, board, chosenEmptyBlank, number)) place(chosenEmptyBlank, number);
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
    /** Typed digits belong to the square they were typed in: they go once focus leaves the grid. */
    forgetTyped: () => setTyped(""),
    restart: () => makeMove({ action: "restart" }),
  };
}
