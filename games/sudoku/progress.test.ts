import { describe, expect, it } from "vitest";

import { canUndo, clashingCells, clashingUnitsOf, isFullWithClashes, isSolved, type Move, notesAt } from "./board";
import { sudokuRules } from "./index";
import {
  boardOf,
  extendsProgress,
  hasStarted,
  MAX_MOVES,
  phaseOf,
  replayProgress,
  startProgress,
  submitMove,
  type SudokuProgress,
} from "./progress";
import {
  clear,
  EMPTY_CELL,
  EMPTY_CELLS,
  GIVEN_CELL,
  note,
  place,
  solutionAt,
  solvingMoves,
  sudokuPuzzle,
  undo,
} from "./test-puzzles";

function play(...moves: Move[]): SudokuProgress {
  return moves.reduce((progress, move) => {
    const submission = submitMove(sudokuPuzzle, progress, move);
    if (!submission.accepted) throw new Error(`move refused: ${submission.reason}`);
    return submission.progress;
  }, startProgress());
}

const board = (...moves: Move[]) => boardOf(sudokuPuzzle, play(...moves));
const refusalOf = (progress: SudokuProgress, move: Move) => submitMove(sudokuPuzzle, progress, move);

/** Two cells in the top row, so the same digit in both clashes. */
const ROW_NEIGHBOUR = 3;

describe("Placing digits in Sudoku", () => {
  it("starts with the givens in place", () => {
    expect(board().digits[GIVEN_CELL]).toBe(5);
    expect(board().digits[EMPTY_CELL]).toBe(0);
  });

  it("places a digit in an empty cell, and replaces it with another", () => {
    expect(submitMove(sudokuPuzzle, startProgress(), place(EMPTY_CELL, 4))).toMatchObject({
      accepted: true,
      effect: "placed",
    });
    expect(board(place(EMPTY_CELL, 1), place(EMPTY_CELL, 4)).digits[EMPTY_CELL]).toBe(4);
  });

  it("accepts a wrong digit: play is free, and only clashes are shown", () => {
    expect(board(place(EMPTY_CELL, 2)).digits[EMPTY_CELL]).toBe(2);
  });

  it("clears a placed digit", () => {
    expect(board(place(EMPTY_CELL, 4), clear(EMPTY_CELL)).digits[EMPTY_CELL]).toBe(0);
  });

  it("refuses to change a given, or a move that changes nothing", () => {
    expect(refusalOf(startProgress(), place(GIVEN_CELL, 1))).toEqual({ accepted: false, reason: "given" });
    expect(refusalOf(startProgress(), clear(GIVEN_CELL))).toEqual({ accepted: false, reason: "given" });
    expect(refusalOf(play(place(EMPTY_CELL, 4)), place(EMPTY_CELL, 4))).toEqual({
      accepted: false,
      reason: "same_digit",
    });
    expect(refusalOf(startProgress(), clear(EMPTY_CELL))).toEqual({ accepted: false, reason: "cell_empty" });
  });
});

describe("Notes in Sudoku", () => {
  it("toggles pencil marks in an empty cell", () => {
    expect(notesAt(board(note(EMPTY_CELL, 4), note(EMPTY_CELL, 1)), EMPTY_CELL)).toEqual([1, 4]);
    expect(notesAt(board(note(EMPTY_CELL, 4), note(EMPTY_CELL, 1), note(EMPTY_CELL, 4)), EMPTY_CELL)).toEqual([1]);
    expect(submitMove(sudokuPuzzle, play(note(EMPTY_CELL, 4)), note(EMPTY_CELL, 4))).toMatchObject({
      effect: "unnoted",
    });
  });

  it("keeps a cell's notes while a digit hides them, and shows them again when it's cleared", () => {
    const placed = board(note(EMPTY_CELL, 4), note(EMPTY_CELL, 7), place(EMPTY_CELL, 4));
    const cleared = board(note(EMPTY_CELL, 4), note(EMPTY_CELL, 7), place(EMPTY_CELL, 4), clear(EMPTY_CELL));

    expect(placed.digits[EMPTY_CELL]).toBe(4);
    expect(notesAt(cleared, EMPTY_CELL)).toEqual([4, 7]);
  });

  it("never changes notes elsewhere when a digit is placed", () => {
    expect(notesAt(board(note(ROW_NEIGHBOUR, 4), place(EMPTY_CELL, 4)), ROW_NEIGHBOUR)).toEqual([4]);
  });

  it("refuses notes in a filled cell or a given", () => {
    expect(refusalOf(play(place(EMPTY_CELL, 4)), note(EMPTY_CELL, 1))).toEqual({
      accepted: false,
      reason: "cell_filled",
    });
    expect(refusalOf(startProgress(), note(GIVEN_CELL, 1))).toEqual({ accepted: false, reason: "given" });
  });
});

describe("Undo in Sudoku", () => {
  it("takes back moves one at a time, newest first", () => {
    const moves = [place(EMPTY_CELL, 1), place(EMPTY_CELL, 4), note(ROW_NEIGHBOUR, 6)];

    expect(notesAt(board(...moves, undo), ROW_NEIGHBOUR)).toEqual([]);
    expect(board(...moves, undo, undo).digits[EMPTY_CELL]).toBe(1);
    expect(board(...moves, undo, undo, undo).digits[EMPTY_CELL]).toBe(0);
  });

  it("brings back a cleared digit", () => {
    expect(board(place(EMPTY_CELL, 4), clear(EMPTY_CELL), undo).digits[EMPTY_CELL]).toBe(4);
  });

  it("restores hidden notes when undoing a placement or a clear", () => {
    const afterPlaceUndo = board(note(EMPTY_CELL, 4), note(EMPTY_CELL, 7), place(EMPTY_CELL, 4), undo);
    expect(afterPlaceUndo.digits[EMPTY_CELL]).toBe(0);
    expect(notesAt(afterPlaceUndo, EMPTY_CELL)).toEqual([4, 7]);

    const afterClearUndo = board(
      note(EMPTY_CELL, 4),
      note(EMPTY_CELL, 7),
      place(EMPTY_CELL, 4),
      clear(EMPTY_CELL),
      undo,
    );
    expect(afterClearUndo.digits[EMPTY_CELL]).toBe(4);
    expect(notesAt(afterClearUndo, EMPTY_CELL)).toEqual([4, 7]);
  });

  it("keeps undoing after new moves, past moves made before an undo", () => {
    const undone = board(place(EMPTY_CELL, 1), place(ROW_NEIGHBOUR, 2), undo, place(ROW_NEIGHBOUR, 6), undo, undo);

    expect(undone.digits[EMPTY_CELL]).toBe(0);
    expect(undone.digits[ROW_NEIGHBOUR]).toBe(0);
  });

  it("refuses to undo once every move has been undone, and says when there is something to undo", () => {
    expect(canUndo(board())).toBe(false);
    expect(canUndo(board(place(EMPTY_CELL, 4)))).toBe(true);
    expect(refusalOf(play(place(EMPTY_CELL, 4), undo), undo)).toEqual({ accepted: false, reason: "nothing_to_undo" });
  });

  it("survives a reload: the saved log replays to the same undo history", () => {
    const progress = play(place(EMPTY_CELL, 1), place(EMPTY_CELL, 4));
    const reloaded = replayProgress(sudokuPuzzle, JSON.parse(JSON.stringify(progress)));
    if (!reloaded.valid) throw new Error("replay refused");

    expect(boardOf(sudokuPuzzle, play(...reloaded.progress.moves, undo)).digits[EMPTY_CELL]).toBe(1);
  });
});

describe("Clashes in Sudoku", () => {
  it("marks every cell whose digit is elsewhere in its row, column or box, never using the solution", () => {
    const clashes = clashingCells(board(place(EMPTY_CELL, 5)));

    expect(clashes[EMPTY_CELL]).toBe(true);
    expect(clashes[GIVEN_CELL]).toBe(true);
    expect(clashes.filter(Boolean)).toHaveLength(2);
  });

  it("doesn't mark a wrong digit that clashes with nothing", () => {
    const wrongButNoClash = board(place(EMPTY_CELL, 2));

    expect(solutionAt(EMPTY_CELL)).not.toBe(2);
    expect(clashingCells(wrongButNoClash).some(Boolean)).toBe(false);
  });

  it("says which of a cell's row, column and box already hold its digit", () => {
    // The top-left box's first row has a given 5, and its column has a given 8 further down.
    expect(clashingUnitsOf(board(place(EMPTY_CELL, 5)), EMPTY_CELL)).toEqual(["row", "box"]);
    expect(clashingUnitsOf(board(place(EMPTY_CELL, 8)), EMPTY_CELL)).toEqual(["column", "box"]);
    expect(clashingUnitsOf(board(place(EMPTY_CELL, solutionAt(EMPTY_CELL))), EMPTY_CELL)).toEqual([]);
    expect(clashingUnitsOf(board(), EMPTY_CELL)).toEqual([]);
  });

  it("clears the clash when either digit goes", () => {
    expect(clashingCells(board(place(EMPTY_CELL, 5), clear(EMPTY_CELL))).some(Boolean)).toBe(false);
    expect(clashingCells(board(place(EMPTY_CELL, 5), undo)).some(Boolean)).toBe(false);
  });

  it("keeps clashing when one copy of a three-way clash is removed, and clears only when one remains", () => {
    const threeWay = board(place(EMPTY_CELL, 5), place(ROW_NEIGHBOUR, 5));
    expect(clashingCells(threeWay)[GIVEN_CELL]).toBe(true);
    expect(clashingCells(threeWay)[EMPTY_CELL]).toBe(true);
    expect(clashingCells(threeWay)[ROW_NEIGHBOUR]).toBe(true);
    expect(threeWay.clashes).toBeGreaterThan(0);

    const twoWay = board(place(EMPTY_CELL, 5), place(ROW_NEIGHBOUR, 5), clear(ROW_NEIGHBOUR));
    expect(clashingCells(twoWay)[GIVEN_CELL]).toBe(true);
    expect(clashingCells(twoWay)[EMPTY_CELL]).toBe(true);
    expect(clashingCells(twoWay)[ROW_NEIGHBOUR]).toBe(false);
    expect(twoWay.clashes).toBeGreaterThan(0);

    const resolved = board(place(EMPTY_CELL, 5), place(ROW_NEIGHBOUR, 5), clear(ROW_NEIGHBOUR), clear(EMPTY_CELL));
    expect(clashingCells(resolved).some(Boolean)).toBe(false);
    expect(resolved.clashes).toBe(0);
  });
});

describe("Solving a Sudoku", () => {
  it("is solved once the grid is full with no clashes, and takes no moves after", () => {
    const solved = play(...solvingMoves);

    expect(isSolved(boardOf(sudokuPuzzle, solved))).toBe(true);
    expect(refusalOf(solved, undo)).toEqual({ accepted: false, reason: "solved" });
  });

  it("needs only what players get of the puzzle, never its solution", () => {
    const publicPuzzle = sudokuRules.publicDefinition(sudokuPuzzle);
    const replay = replayProgress(publicPuzzle, play(...solvingMoves));

    expect(replay.valid && isSolved(replay.board)).toBe(true);
  });

  it("isn't solved while the full grid has a clash", () => {
    const lastCell = EMPTY_CELLS.at(-1)!;
    const wrongLast = [...solvingMoves.slice(0, -1), place(lastCell, 5)];
    const fixed = [...wrongLast, place(lastCell, solutionAt(lastCell))];

    expect(isSolved(board(...wrongLast))).toBe(false);
    expect(isFullWithClashes(board(...wrongLast))).toBe(true);
    expect(isSolved(board(...fixed))).toBe(true);
    expect(isFullWithClashes(board(...fixed))).toBe(false);
    expect(isFullWithClashes(board(place(EMPTY_CELL, 5)))).toBe(false);
  });
});

describe("Where a Sudoku play stands", () => {
  it("is playing, solved, or out of moves once the log is full", () => {
    const fullLog = {
      moves: Array.from({ length: MAX_MOVES }, (_, index) => note(EMPTY_CELL, (index % 9) + 1)),
    };

    expect(phaseOf(sudokuPuzzle, play(place(EMPTY_CELL, 4)))).toBe("playing");
    expect(phaseOf(sudokuPuzzle, play(...solvingMoves))).toBe("solved");
    expect(phaseOf(sudokuPuzzle, fullLog)).toBe("out-of-moves");
  });

  it("has started once a move is made", () => {
    expect(hasStarted(startProgress())).toBe(false);
    expect(hasStarted(play(note(EMPTY_CELL, 1)))).toBe(true);
  });
});

describe("Re-checking saved Sudoku progress", () => {
  it("accepts progress made with the rules, keeping only the moves' own fields", () => {
    const progress = play(place(EMPTY_CELL, 4), note(ROW_NEIGHBOUR, 2), clear(EMPTY_CELL), undo);
    const snapshot = { moves: progress.moves.map((move) => ({ ...move, extra: "dropped" })) };

    expect(replayProgress(sudokuPuzzle, snapshot)).toMatchObject({ valid: true, progress });
  });

  it("refuses a move the rules refuse, saying which", () => {
    const snapshot = { moves: [place(EMPTY_CELL, 4), place(GIVEN_CELL, 4)] };

    expect(replayProgress(sudokuPuzzle, snapshot)).toEqual({ valid: false, reason: "given", moveIndex: 1 });
  });

  it.each([
    ["not an object", "moves"],
    ["no moves list", {}],
    ["a cell off the grid", { moves: [{ action: "place", cell: 81, digit: 1 }] }],
    ["a cell that isn't a whole number", { moves: [{ action: "place", cell: 2.5, digit: 1 }] }],
    ["a digit out of range", { moves: [{ action: "note", cell: 2, digit: 0 }] }],
    ["a clear with a digit", { moves: [{ action: "clear", cell: 2, digit: 4 }] }],
    ["an undo with a cell", { moves: [{ action: "undo", cell: 2 }] }],
    ["an unknown action", { moves: [{ action: "erase", cell: 2 }] }],
    ["more moves than the cap", { moves: Array.from({ length: MAX_MOVES + 1 }, () => note(EMPTY_CELL, 1)) }],
  ])("refuses progress with %s", (_, snapshot) => {
    expect(replayProgress(sudokuPuzzle, snapshot)).toEqual({ valid: false, reason: "malformed" });
  });

  it("refuses a move past the cap rather than making a log the server would refuse", () => {
    const atTheCap = { moves: Array.from({ length: MAX_MOVES }, () => note(EMPTY_CELL, 1)) };

    expect(replayProgress(sudokuPuzzle, atTheCap).valid).toBe(true);
    expect(submitMove(sudokuPuzzle, atTheCap, note(EMPTY_CELL, 1))).toEqual({
      accepted: false,
      reason: "too_many_moves",
    });
  });

  it("reports solved rather than too_many_moves when solved on the 1000th move", () => {
    const paddingCount = MAX_MOVES - solvingMoves.length;
    const padding = Array.from({ length: paddingCount }, () => note(EMPTY_CELL, 1));
    const solvedAtCap = { moves: [...padding, ...solvingMoves] };

    expect(solvedAtCap.moves).toHaveLength(MAX_MOVES);
    expect(replayProgress(sudokuPuzzle, solvedAtCap).valid).toBe(true);
    expect(phaseOf(sudokuPuzzle, solvedAtCap)).toBe("solved");
    expect(submitMove(sudokuPuzzle, solvedAtCap, undo)).toEqual({ accepted: false, reason: "solved" });
  });
});

describe("Moving saved Sudoku progress forward", () => {
  it("allows adding moves, undo included, and refuses dropping or changing one", () => {
    const saved = play(place(EMPTY_CELL, 4), note(ROW_NEIGHBOUR, 2));

    expect(extendsProgress(saved, play(place(EMPTY_CELL, 4), note(ROW_NEIGHBOUR, 2), undo))).toBe(true);
    expect(extendsProgress(saved, play(place(EMPTY_CELL, 4)))).toBe(false);
    expect(extendsProgress(saved, play(place(EMPTY_CELL, 4), note(ROW_NEIGHBOUR, 3)))).toBe(false);
    expect(extendsProgress(saved, play(place(EMPTY_CELL, 1), note(ROW_NEIGHBOUR, 2)))).toBe(false);
  });
});
