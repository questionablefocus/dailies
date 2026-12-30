import { describe, expect, it } from "vitest";

import { sudokuPuzzle } from "../../games/sudoku/test-puzzles";
import { digitBit } from "./candidates";
import { countSolutions } from "./count-solutions";
import { gradePuzzle, solveLikeAPlayer, type Technique, TECHNIQUES } from "./grade";
import { PUZZLE_NEEDING, TOO_HARD } from "./test-fixtures";

const techniqueNamed = (name: string) => TECHNIQUES.find((technique) => technique.name === name)!;

describe("Solving a Sudoku like a player", () => {
  it.each(TECHNIQUES.map((technique) => [technique.name, PUZZLE_NEEDING[technique.name]!] as const))(
    "solves a puzzle needing %s, with nothing harder, to its one solution",
    (name, givens) => {
      const { count, first } = countSolutions(givens);
      const solve = solveLikeAPlayer(givens);

      expect(count).toBe(1);
      expect(solve.solution).toBe(first);
      expect(solve.hardest?.name).toBe(name);
    },
  );

  it.each(TECHNIQUES.slice(1).map((technique) => [technique.name, PUZZLE_NEEDING[technique.name]!] as const))(
    "gets stuck on the puzzle needing %s without it",
    (name, givens) => {
      const simpler = TECHNIQUES.slice(0, TECHNIQUES.indexOf(techniqueNamed(name)));

      expect(solveLikeAPlayer(givens, simpler).solution).toBeUndefined();
    },
  );

  it("never takes a cell's digit in the solution out of its candidates", () => {
    for (const givens of Object.values(PUZZLE_NEEDING)) {
      const solution = countSolutions(givens).first!;
      const checked: Technique[] = TECHNIQUES.map(({ name, grade, step }) => ({
        name,
        grade,
        step: (grid) => {
          const stepped = step(grid);
          const lost = grid.digits.findIndex(
            (digit, cell) => digit === 0 && !(grid.candidates[cell]! & digitBit(Number(solution[cell]))),
          );
          if (lost !== -1) throw new Error(`${name} took the solution out of cell ${lost} in ${givens}`);
          return stepped;
        },
      }));

      expect(solveLikeAPlayer(givens, checked).solution).toBe(solution);
    }
  });

  it("gives up, without guessing, on a puzzle that needs more than its techniques", () => {
    expect(solveLikeAPlayer(TOO_HARD.inkala).solution).toBeUndefined();
    expect(solveLikeAPlayer(TOO_HARD.random).solution).toBeUndefined();
  });
});

describe("Grading a Sudoku", () => {
  it("is the grade of the hardest technique it needs", () => {
    expect(gradePuzzle(PUZZLE_NEEDING["naked pair"]!)).toBe("medium");
    expect(gradePuzzle(PUZZLE_NEEDING["hidden pair"]!)).toBe("medium");
    expect(gradePuzzle(PUZZLE_NEEDING.pointing!)).toBe("medium");
    expect(gradePuzzle(PUZZLE_NEEDING["naked triple"]!)).toBe("hard");
    expect(gradePuzzle(PUZZLE_NEEDING["X-wing"]!)).toBe("hard");
    expect(gradePuzzle(PUZZLE_NEEDING.swordfish!)).toBe("expert");
    expect(gradePuzzle(PUZZLE_NEEDING["simple colouring"]!)).toBe("expert");
  });

  it("is easy, too easy to publish, when singles alone solve it", () => {
    expect(gradePuzzle(PUZZLE_NEEDING["naked single"]!)).toBe("easy");
    expect(gradePuzzle(PUZZLE_NEEDING["hidden single"]!)).toBe("easy");
  });

  it("has no grade for a puzzle the techniques can't solve, one with nothing to solve, or clashing givens", () => {
    expect(gradePuzzle(TOO_HARD.inkala)).toBeUndefined();
    expect(gradePuzzle(sudokuPuzzle.solution)).toBeUndefined();
    expect(gradePuzzle(`11${"0".repeat(79)}`)).toBeUndefined();
  });
});
