import { describe, expect, it, vi } from "vitest";

import { sudokuPuzzle } from "../games/sudoku/test-puzzles";
import { solvingMoves } from "../games/sudoku/test-puzzles";
import { adapterFor } from "./game-adapters";

/** Counts the boards Sudoku's move log starts, one per replay of a log. */
const replays = vi.hoisted(() => ({ count: 0 }));

vi.mock("../games/sudoku/board", async (importOriginal) => {
  const board = await importOriginal<typeof import("../games/sudoku/board")>();
  return {
    ...board,
    sudokuMoves: {
      ...board.sudokuMoves,
      startBoard: (puzzle: Parameters<typeof board.sudokuMoves.startBoard>[0]) => {
        replays.count += 1;
        return board.sudokuMoves.startBoard(puzzle);
      },
    },
  };
});

describe("Saving Sudoku progress on the server", () => {
  it("replays the move logs at most twice: the saved one and the sent one", () => {
    const saved = { moves: solvingMoves.slice(0, 20) };
    const sent = { moves: solvingMoves.slice(0, 21) };
    // Stored rows come back from D1 as fresh objects, as they do here.
    const definition = structuredClone(sudokuPuzzle);
    replays.count = 0;

    const check = adapterFor("sudoku").checkProgress(definition, sent, saved);

    expect(check).toMatchObject({ accepted: true, state: { outcome: { solved: false, difficulty: "hard" } } });
    expect(replays.count).toBeLessThanOrEqual(2);
  });
});
