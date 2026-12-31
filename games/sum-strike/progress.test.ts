import { describe, expect, it } from "vitest";

import { cellState, isSolved, lineSums, livesLeft, type Move } from "./board";
import {
  boardOf,
  extendsProgress,
  hasStarted,
  MAX_MOVES,
  phaseOf,
  replayProgress,
  startProgress,
  submitMove,
  type SumStrikeProgress,
} from "./progress";
import {
  circle,
  KEPT_CELLS,
  restart,
  strike,
  strikePuzzle,
  STRUCK_CELLS,
  threeMistakes,
  uncircle,
} from "./test-puzzles";

function play(...moves: Move[]): SumStrikeProgress {
  return moves.reduce((progress, move) => {
    const submission = submitMove(strikePuzzle, progress, move);
    if (!submission.accepted) throw new Error(`move refused: ${submission.reason}`);
    return submission.progress;
  }, startProgress());
}

const board = (...moves: Move[]) => boardOf(strikePuzzle, play(...moves));
const struckCell = STRUCK_CELLS[0]!;
const keptCell = KEPT_CELLS[0]!;

describe("Striking out a cell in Sum Strike", () => {
  it("strikes out a cell the solution strikes out", () => {
    const submission = submitMove(strikePuzzle, startProgress(), strike(struckCell));

    expect(submission).toMatchObject({ accepted: true, effect: "struck" });
    expect(cellState(board(strike(struckCell)), struckCell)).toBe("struck");
  });

  it("doesn't strike out a cell the solution keeps: it is kept with a fixed circle and costs a life", () => {
    const submission = submitMove(strikePuzzle, startProgress(), strike(keptCell));
    const afterMistake = board(strike(keptCell));

    expect(submission).toMatchObject({ accepted: true, effect: "mistake" });
    expect(cellState(afterMistake, keptCell)).toBe("kept");
    expect(afterMistake.mistakes).toBe(1);
    expect(livesLeft(afterMistake.mistakes)).toBe(2);
  });

  it("refuses to strike a cell that is already struck or circled", () => {
    expect(submitMove(strikePuzzle, play(strike(struckCell)), strike(struckCell))).toEqual({
      accepted: false,
      reason: "cell_struck",
    });
    expect(submitMove(strikePuzzle, play(circle(struckCell)), strike(struckCell))).toEqual({
      accepted: false,
      reason: "cell_circled",
    });
  });

  it("refuses to strike or circle a cell a mistake kept, since its fixed circle never comes off", () => {
    const afterMistake = play(strike(keptCell));

    expect(submitMove(strikePuzzle, afterMistake, strike(keptCell))).toEqual({
      accepted: false,
      reason: "fixed_circle",
    });
    expect(submitMove(strikePuzzle, afterMistake, circle(keptCell))).toEqual({
      accepted: false,
      reason: "fixed_circle",
    });
  });

  it("solves the puzzle once every cell the solution strikes out is struck, and takes no moves after", () => {
    const solved = board(...STRUCK_CELLS.map(strike));

    const { rows, columns } = lineSums(strikePuzzle, solved);

    expect(isSolved(solved)).toBe(true);
    expect([...rows, ...columns].every((line) => line.complete)).toBe(true);
    expect(submitMove(strikePuzzle, play(...STRUCK_CELLS.map(strike)), circle(keptCell))).toEqual({
      accepted: false,
      reason: "solved",
    });
  });
});

describe("Circling a cell in Sum Strike", () => {
  it("circles an open cell as a note, and uncircles it again", () => {
    expect(cellState(board(circle(keptCell)), keptCell)).toBe("circled");
    expect(cellState(board(circle(keptCell), uncircle(keptCell)), keptCell)).toBe("open");
  });

  it("refuses to circle a struck or circled cell, or to uncircle one that isn't circled", () => {
    expect(submitMove(strikePuzzle, play(strike(struckCell)), circle(struckCell))).toMatchObject({
      reason: "cell_struck",
    });
    expect(submitMove(strikePuzzle, play(circle(keptCell)), circle(keptCell))).toMatchObject({
      reason: "cell_circled",
    });
    expect(submitMove(strikePuzzle, startProgress(), uncircle(keptCell))).toMatchObject({ reason: "not_circled" });
  });

  it("refuses to uncircle a cell a mistake kept", () => {
    expect(submitMove(strikePuzzle, play(strike(keptCell)), uncircle(keptCell))).toEqual({
      accepted: false,
      reason: "fixed_circle",
    });
  });
});

describe("Running out of lives in Sum Strike", () => {
  it("locks the board after the third mistake: only a restart is allowed", () => {
    const outOfLives = play(circle(struckCell), ...threeMistakes);

    expect(livesLeft(boardOf(strikePuzzle, outOfLives).mistakes)).toBe(0);
    expect(submitMove(strikePuzzle, outOfLives, strike(STRUCK_CELLS[1]!))).toEqual({
      accepted: false,
      reason: "out_of_lives",
    });
    expect(submitMove(strikePuzzle, outOfLives, circle(STRUCK_CELLS[1]!))).toEqual({
      accepted: false,
      reason: "out_of_lives",
    });
    expect(submitMove(strikePuzzle, outOfLives, uncircle(struckCell))).toEqual({
      accepted: false,
      reason: "out_of_lives",
    });
  });

  it("refuses a restart while lives are left", () => {
    expect(submitMove(strikePuzzle, play(strike(keptCell)), restart)).toEqual({
      accepted: false,
      reason: "lives_left",
    });
  });

  it("restarts with a clear board and three lives, counting only this attempt's mistakes", () => {
    const restarted = board(strike(struckCell), ...threeMistakes, restart, strike(keptCell));

    expect(cellState(restarted, struckCell)).toBe("open");
    expect(cellState(restarted, keptCell)).toBe("kept");
    expect(restarted.mistakes).toBe(1);
    expect(livesLeft(restarted.mistakes)).toBe(2);
  });
});

describe("Row and column sums in Sum Strike", () => {
  it("add up the digits not struck out so far, complete only once a line meets its target", () => {
    const [row, column] = struckCell;
    const { rows, columns } = lineSums(strikePuzzle, board(strike(struckCell)));
    const digit = strikePuzzle.grid[row]![column]!;
    const rowDigits = strikePuzzle.grid[row]!.reduce((sum, value) => sum + value, 0);

    expect(rows[row]).toEqual({ target: expect.any(Number), sum: rowDigits - digit, complete: false });
    expect(columns[column]?.complete).toBe(false);
  });
});

describe("Where a Sum Strike play stands", () => {
  it("is playing, out of lives, solved, or out of moves once the log is full", () => {
    const fullLog = {
      moves: Array.from({ length: MAX_MOVES }, (_, index) => (index % 2 === 0 ? circle(keptCell) : uncircle(keptCell))),
    };

    expect(phaseOf(strikePuzzle, play(strike(keptCell)))).toBe("playing");
    expect(phaseOf(strikePuzzle, play(...threeMistakes))).toBe("out-of-lives");
    expect(phaseOf(strikePuzzle, play(...STRUCK_CELLS.map(strike)))).toBe("solved");
    expect(phaseOf(strikePuzzle, fullLog)).toBe("out-of-moves");
  });
});

describe("Starting a Sum Strike play", () => {
  it("has started once a move is made", () => {
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(play(circle(keptCell)))).toBe(true);
  });
});

describe("Re-checking saved Sum Strike progress", () => {
  it("accepts progress made with the rules, keeping only the moves' own fields", () => {
    const progress = play(strike(struckCell), circle(keptCell), ...threeMistakes.slice(1));
    const snapshot = { moves: progress.moves.map((move) => ({ ...move, note: "extra" })) };

    expect(replayProgress(strikePuzzle, snapshot)).toMatchObject({ valid: true, progress });
  });

  it("refuses a move the rules refuse, saying which", () => {
    const snapshot = { moves: [strike(struckCell), strike(struckCell)] };

    expect(replayProgress(strikePuzzle, snapshot)).toEqual({ valid: false, reason: "cell_struck", moveIndex: 1 });
  });

  it.each([
    ["not an object", "moves"],
    ["no moves list", {}],
    ["a cell off the grid", { moves: [{ action: "strike", cell: [7, 0] }] }],
    ["an unknown action", { moves: [{ action: "erase", cell: [0, 0] }] }],
    ["a restart with a cell", { moves: [{ action: "restart", cell: [0, 0] }] }],
    ["more moves than the cap", { moves: Array.from({ length: MAX_MOVES + 1 }, () => circle(keptCell)) }],
  ])("refuses progress with %s", (_, snapshot) => {
    expect(replayProgress(strikePuzzle, snapshot)).toEqual({ valid: false, reason: "malformed" });
  });

  it("refuses a move past the cap rather than making a log the server would refuse", () => {
    const atTheCap = {
      moves: Array.from({ length: MAX_MOVES }, (_, index) => (index % 2 === 0 ? circle(keptCell) : uncircle(keptCell))),
    };

    expect(replayProgress(strikePuzzle, atTheCap).valid).toBe(true);
    expect(submitMove(strikePuzzle, atTheCap, circle(keptCell))).toEqual({ accepted: false, reason: "too_many_moves" });
  });

  it("reports solved rather than too_many_moves when solved on the 1000th move", () => {
    const paddingCount = MAX_MOVES - STRUCK_CELLS.length;
    const padding = Array.from({ length: paddingCount }, (_, index) =>
      index % 2 === 0 ? circle(keptCell) : uncircle(keptCell),
    );
    const solvedAtCap = { moves: [...padding, ...STRUCK_CELLS.map(strike)] };

    expect(solvedAtCap.moves).toHaveLength(MAX_MOVES);
    expect(replayProgress(strikePuzzle, solvedAtCap).valid).toBe(true);
    expect(phaseOf(strikePuzzle, solvedAtCap)).toBe("solved");
    expect(submitMove(strikePuzzle, solvedAtCap, circle(KEPT_CELLS[1]!))).toEqual({
      accepted: false,
      reason: "solved",
    });
  });
});

describe("Moving saved Sum Strike progress forward", () => {
  it("allows adding moves, and refuses dropping or changing one", () => {
    const saved = play(strike(struckCell), circle(keptCell));

    expect(extendsProgress(saved, play(strike(struckCell), circle(keptCell), uncircle(keptCell)))).toBe(true);
    expect(extendsProgress(saved, play(strike(struckCell)))).toBe(false);
    expect(extendsProgress(saved, play(strike(struckCell), circle(KEPT_CELLS[1]!)))).toBe(false);
  });
});
