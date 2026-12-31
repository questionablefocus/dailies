import { describe, expect, it } from "vitest";

import { bankWithUse, canTry, isEquationComplete, isFilled, isRuledOut, isSolved, livesLeft, type Move } from "./board";
import {
  boardOf,
  extendsProgress,
  hasStarted,
  MAX_MOVES,
  type NumberCrossProgress,
  phaseOf,
  replayProgress,
  startProgress,
  submitMove,
} from "./progress";
import { equationsThrough, type NumberCrossPuzzle } from "./puzzle";
import {
  largePuzzle,
  place,
  repeatedNumberPuzzle,
  restart,
  smallPuzzle,
  solve,
  threeCell,
  threeMistakes,
  twelveCell,
  twoCell,
} from "./test-puzzles";

function playOn(puzzle: NumberCrossPuzzle, ...moves: Move[]): NumberCrossProgress {
  return moves.reduce((progress, move) => {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) throw new Error(`move refused: ${submission.reason}`);
    return submission.progress;
  }, startProgress());
}

const play = (...moves: Move[]) => playOn(smallPuzzle, ...moves);
const board = (...moves: Move[]) => boardOf(smallPuzzle, play(...moves));
const refusalOf = (progress: NumberCrossProgress, move: Move) => submitMove(smallPuzzle, progress, move);

const fortyTwoCell = largePuzzle.blanks[0]!;
const eightyFiveCell = largePuzzle.blanks[1]!;
const fiftyThreeCell = largePuzzle.blanks[2]!;
/** Three wrong numbers on the Large example that leave 42 in the bank. */
const largeMistakes = [place(eightyFiveCell, 2), place(eightyFiveCell, 18), place(fiftyThreeCell, 2)];

describe("Placing a number in Number Cross", () => {
  it("places the solution's number in a blank and uses up its copy in the bank", () => {
    const placed = board(place(threeCell, 3));

    expect(submitMove(smallPuzzle, startProgress(), place(threeCell, 3))).toMatchObject({
      accepted: true,
      effect: "placed",
    });
    expect(isFilled(smallPuzzle, placed, threeCell)).toBe(true);
    expect(isFilled(smallPuzzle, placed, twoCell)).toBe(false);
    expect(bankWithUse(smallPuzzle, placed)).toEqual([
      { number: 2, used: false },
      { number: 3, used: true },
      { number: 12, used: false },
    ]);
  });

  it("doesn't place a wrong number: the cell stays empty, a life is lost and the number is ruled out there", () => {
    const afterMistake = board(place(threeCell, 2));

    expect(submitMove(smallPuzzle, startProgress(), place(threeCell, 2))).toMatchObject({
      accepted: true,
      effect: "mistake",
    });
    expect(isFilled(smallPuzzle, afterMistake, threeCell)).toBe(false);
    expect(livesLeft(afterMistake.mistakes)).toBe(2);
    expect(isRuledOut(smallPuzzle, afterMistake, threeCell, 2)).toBe(true);
    expect(isRuledOut(smallPuzzle, afterMistake, twelveCell, 2)).toBe(false);
  });

  it("counts a number that fits the equation as wrong unless it's the one solution's number", () => {
    // 2 × 12 = 24 holds too, but the solution has 12 × 2.
    expect(submitMove(smallPuzzle, startProgress(), place(twelveCell, 2))).toMatchObject({ effect: "mistake" });
  });

  it("says which numbers can be tried in which squares", () => {
    const afterMistake = board(place(threeCell, 2));

    expect(canTry(smallPuzzle, afterMistake, threeCell, 3)).toBe(true);
    expect(canTry(smallPuzzle, afterMistake, threeCell, 2)).toBe(false);
    expect(canTry(smallPuzzle, afterMistake, threeCell, 7)).toBe(false);
    expect(canTry(smallPuzzle, afterMistake, [2, 2], 3)).toBe(false);
    expect(canTry(smallPuzzle, board(place(threeCell, 3)), threeCell, 3)).toBe(false);
  });

  it("refuses a number already ruled out for that blank, without costing another life", () => {
    expect(refusalOf(play(place(threeCell, 2)), place(threeCell, 2))).toEqual({ accepted: false, reason: "ruled_out" });
  });

  it("refuses a cell that isn't a blank, a filled blank, and a number the bank doesn't have left", () => {
    expect(refusalOf(startProgress(), place([2, 2], 46))).toEqual({ accepted: false, reason: "not_a_blank" });
    expect(refusalOf(startProgress(), place([0, 1], 2))).toEqual({ accepted: false, reason: "not_a_blank" });
    expect(refusalOf(startProgress(), place([8, 8], 2))).toEqual({ accepted: false, reason: "not_a_blank" });
    expect(refusalOf(play(place(threeCell, 3)), place(threeCell, 3))).toEqual({
      accepted: false,
      reason: "cell_filled",
    });
    expect(refusalOf(startProgress(), place(threeCell, 7))).toEqual({ accepted: false, reason: "not_in_bank" });
    expect(refusalOf(play(place(threeCell, 3)), place(twoCell, 3))).toEqual({ accepted: false, reason: "not_in_bank" });
  });

  it("keeps each copy of a repeated number until it's placed", () => {
    const [first, second] = repeatedNumberPuzzle.blanks;
    const onePlaced = playOn(repeatedNumberPuzzle, place(first!, 6));

    expect(bankWithUse(repeatedNumberPuzzle, boardOf(repeatedNumberPuzzle, onePlaced))).toEqual([
      { number: 6, used: true },
      { number: 6, used: false },
    ]);
    expect(submitMove(repeatedNumberPuzzle, onePlaced, place(second!, 6))).toMatchObject({ effect: "placed" });
  });

  it("shows an equation as complete once all its numbers are in", () => {
    const [across] = equationsThrough(smallPuzzle, twoCell);

    expect(isEquationComplete(smallPuzzle, board(place(twelveCell, 12)), across!)).toBe(false);
    expect(isEquationComplete(smallPuzzle, board(place(twelveCell, 12), place(twoCell, 2)), across!)).toBe(true);
  });

  it("solves the puzzle once every blank is filled, and takes no moves after", () => {
    const solved = play(...solve(smallPuzzle));

    expect(isSolved(boardOf(smallPuzzle, solved))).toBe(true);
    expect(phaseOf(smallPuzzle, solved)).toBe("solved");
    expect(refusalOf(solved, restart)).toEqual({ accepted: false, reason: "solved" });
  });
});

describe("What a Number Cross board shows", () => {
  it("counts givens and placed numbers as filled, but never an operator or an empty square", () => {
    const empty = board();

    expect(isFilled(smallPuzzle, empty, [2, 2])).toBe(true);
    expect(isFilled(smallPuzzle, empty, [0, 1])).toBe(false);
    expect(isFilled(smallPuzzle, empty, [1, 0])).toBe(false);
  });
});

describe("Running out of lives in Number Cross", () => {
  it("locks the board after the third mistake: only a restart is allowed", () => {
    const outOfLives = play(...threeMistakes);

    expect(phaseOf(smallPuzzle, outOfLives)).toBe("out-of-lives");
    expect(refusalOf(outOfLives, place(threeCell, 3))).toEqual({ accepted: false, reason: "out_of_lives" });
  });

  it("refuses a restart while lives are left", () => {
    expect(refusalOf(play(place(threeCell, 2)), restart)).toEqual({ accepted: false, reason: "lives_left" });
  });

  it("restarts with a clear board, nothing ruled out and three lives", () => {
    const restarted = boardOf(largePuzzle, playOn(largePuzzle, place(fortyTwoCell, 42), ...largeMistakes, restart));

    expect(livesLeft(restarted.mistakes)).toBe(3);
    expect(isFilled(largePuzzle, restarted, fortyTwoCell)).toBe(false);
    expect(isRuledOut(largePuzzle, restarted, eightyFiveCell, 2)).toBe(false);
  });
});

describe("A Number Cross move log", () => {
  it("starts with no moves, which is never saved", () => {
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(play(place(threeCell, 2)))).toBe(true);
  });

  it("replays a saved log, keeping only each move's own fields", () => {
    const sent = { moves: [{ ...place(threeCell, 3), extra: true }, place(twelveCell, 2)] };

    expect(replayProgress(smallPuzzle, sent)).toMatchObject({
      valid: true,
      progress: { moves: [place(threeCell, 3), place(twelveCell, 2)] },
    });
  });

  it.each([
    ["not a log", "moves"],
    ["an unknown action", { moves: [{ action: "clear", cell: threeCell }] }],
    ["a number that can't be in a grid", { moves: [place(threeCell, 100)] }],
    ["a cell off every grid", { moves: [place([9, 0], 3)] }],
    ["a restart with a cell", { moves: [{ action: "restart", cell: threeCell }] }],
  ])("refuses %s", (_, snapshot) => {
    expect(replayProgress(smallPuzzle, snapshot)).toEqual({ valid: false, reason: "malformed" });
  });

  it("refuses a log with a move the rules don't allow, saying which", () => {
    expect(replayProgress(smallPuzzle, { moves: [place(threeCell, 3), place(threeCell, 3)] })).toEqual({
      valid: false,
      reason: "cell_filled",
      moveIndex: 1,
    });
  });

  it("only extends a log by adding moves after the saved ones", () => {
    const saved = play(place(threeCell, 3));

    expect(extendsProgress(saved, play(place(threeCell, 3), place(twoCell, 2)))).toBe(true);
    expect(extendsProgress(saved, play(place(twoCell, 2)))).toBe(false);
  });

  it(`holds at most ${MAX_MOVES} moves; a play at the cap is out of moves, even when it's out of lives too`, () => {
    const failedAttempts = Array.from({ length: (MAX_MOVES - 4) / 4 }, () => [...largeMistakes, restart]).flat();
    const atCap = playOn(largePuzzle, ...failedAttempts, place(fortyTwoCell, 42), ...largeMistakes);

    expect(atCap.moves).toHaveLength(MAX_MOVES);
    expect(phaseOf(largePuzzle, atCap)).toBe("out-of-moves");
    expect(submitMove(largePuzzle, atCap, restart)).toEqual({ accepted: false, reason: "too_many_moves" });
    expect(replayProgress(largePuzzle, { moves: [...atCap.moves, restart] })).toEqual({
      valid: false,
      reason: "malformed",
    });
  });

  it("replays a large puzzle's solve", () => {
    expect(phaseOf(largePuzzle, playOn(largePuzzle, ...solve(largePuzzle)))).toBe("solved");
  });
});
