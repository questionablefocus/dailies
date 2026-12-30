import { describe, expect, it } from "vitest";

import { sudokuPuzzle } from "../../games/sudoku/test-puzzles";
import { countSolutions } from "./count-solutions";
import { TOO_HARD } from "./test-fixtures";

const EMPTY = "0".repeat(81);

describe("Counting a Sudoku's solutions", () => {
  it("finds the one solution of a proper puzzle", () => {
    expect(countSolutions(sudokuPuzzle.givens)).toEqual({ count: 1, first: sudokuPuzzle.solution });
  });

  it("proves even the hardest puzzles have one solution", () => {
    expect(countSolutions(TOO_HARD.inkala)).toEqual({
      count: 1,
      first: "812753649943682175675491283154237896369845721287169534521974368438526917796318452",
    });
  });

  it("stops counting at the limit, by default once it has found two", () => {
    expect(countSolutions(EMPTY).count).toBe(2);
    expect(countSolutions(EMPTY, 5).count).toBe(5);
  });

  it("finds a second solution when too many givens are missing", () => {
    const topRowsSwappable = "0".repeat(18) + sudokuPuzzle.solution.slice(18);

    expect(countSolutions(topRowsSwappable).count).toBe(2);
  });

  it("finds nothing when the givens clash, or leave a cell nothing can go in", () => {
    expect(countSolutions(`11${"0".repeat(79)}`)).toEqual({ count: 0, first: undefined });
    expect(countSolutions(`123456780000000009${"0".repeat(63)}`)).toEqual({ count: 0, first: undefined });
  });
});
