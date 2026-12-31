import { describe, expect, it } from "vitest";

import { sudokuPuzzle } from "../../games/sudoku/test-puzzles";
import { digitBit } from "./candidates";
import { countSolutions } from "./count-solutions";
import { gradePuzzle, solveLikeAPlayer, type Technique, TECHNIQUES } from "./grade";
import { RANDOM_PUZZLES } from "./random-puzzles";
import { colourTrap, colourWrap, type FindStep, type Step } from "./techniques";
import { PUZZLE_NEEDING, PUZZLE_NEEDING_COLOUR_TRAP, TOO_HARD } from "./test-fixtures";

const techniqueNamed = (name: string) => TECHNIQUES.find((technique) => technique.name === name)!;

/** The givens with rows and columns swapped, so a technique that looks along rows has to look along columns. */
const transposed = (givens: string) =>
  Array.from({ length: 81 }, (_, cell) => givens[(cell % 9) * 9 + Math.floor(cell / 9)]).join("");

/** Every technique, with simple colouring using only one of its rules. */
const colouringOnly = (find: FindStep): Technique[] =>
  TECHNIQUES.map((technique) => (technique.name === "simple colouring" ? { ...technique, find } : technique));

/** Why a step is wrong against the solution, or undefined if it's right. */
function wrongPartOf(step: Step, solution: string): string | undefined {
  if (step.kind === "place") {
    return Number(solution[step.cell]) === step.digit ? undefined : `places ${step.digit} in cell ${step.cell}`;
  }
  const wrong = step.eliminations.find(({ cell, digits }) => digits & digitBit(Number(solution[cell])));
  return wrong && `takes ${solution[wrong.cell]} out of cell ${wrong.cell}`;
}

/** The solver's techniques, each checking every step it finds against the solution. */
function checkedAgainst(solution: string, givens: string): Technique[] {
  return TECHNIQUES.map((technique) => ({
    ...technique,
    find: (grid) => {
      const step = technique.find(grid);
      const wrong = step && wrongPartOf(step, solution);
      if (wrong) throw new Error(`${technique.name} ${wrong} in ${givens}`);
      return step;
    },
  }));
}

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

  it.each(["X-wing", "swordfish"])("finds a %s along columns as well as rows", (name) => {
    const givens = transposed(PUZZLE_NEEDING[name]!);

    expect(solveLikeAPlayer(givens).hardest?.name).toBe(name);
    expect(solveLikeAPlayer(givens).solution).toBe(countSolutions(givens).first);
  });

  it("uses both rules of simple colouring: colour wrap and colour trap", () => {
    const wrapPuzzle = PUZZLE_NEEDING["simple colouring"]!;

    expect(solveLikeAPlayer(wrapPuzzle, colouringOnly(colourTrap)).solution).toBeUndefined();
    expect(solveLikeAPlayer(PUZZLE_NEEDING_COLOUR_TRAP, colouringOnly(colourWrap)).solution).toBeUndefined();
    expect(solveLikeAPlayer(PUZZLE_NEEDING_COLOUR_TRAP).solution).toBe(
      countSolutions(PUZZLE_NEEDING_COLOUR_TRAP).first,
    );
  });

  it("never makes a wrong step, on the test puzzles and 99 random ones", () => {
    const puzzles = [...Object.values(PUZZLE_NEEDING), PUZZLE_NEEDING_COLOUR_TRAP, ...RANDOM_PUZZLES];
    for (const givens of puzzles) {
      const solution = countSolutions(givens).first!;
      const solve = solveLikeAPlayer(givens, checkedAgainst(solution, givens));

      expect([solution, undefined]).toContain(solve.solution);
    }
  });

  it("gives up, without guessing, on a puzzle that needs more than its techniques", () => {
    expect(solveLikeAPlayer(TOO_HARD.inkala).solution).toBeUndefined();
    expect(solveLikeAPlayer(TOO_HARD.random).solution).toBeUndefined();
  });

  it("counts the times it got stuck on singles, by the grade of the hardest technique it needed then", () => {
    const solve = solveLikeAPlayer(PUZZLE_NEEDING["X-wing"]!);

    expect(solve.grade).toBe("hard");
    expect(solve.stuckPointsByGrade).toMatchObject({ easy: 0, expert: 0 });
    expect(solve.stuckPointsByGrade.hard).toBeGreaterThanOrEqual(1);
    expect(solveLikeAPlayer(PUZZLE_NEEDING["naked pair"]!).stuckPointsByGrade).toMatchObject({ hard: 0, expert: 0 });
    expect(solveLikeAPlayer(PUZZLE_NEEDING["naked single"]!).stuckPointsByGrade).toEqual({
      easy: 0,
      medium: 0,
      hard: 0,
      expert: 0,
    });
  });

  it("collapses multiple consecutive elimination steps before a placement into one stuck point at the hardest grade", () => {
    // Start from an easy puzzle whose solution is known, and force a medium elimination followed by a hard elimination
    // before any placement happens, verifying both collapse into one stuck point credited to the hardest grade.
    const givens = PUZZLE_NEEDING["naked single"]!;
    const solution = countSolutions(givens).first!;
    let phase = 0;
    const eliminateWrongCandidate = (grid: Parameters<FindStep>[0]): Step | undefined => {
      for (let cell = 0; cell < 81; cell++) {
        if (grid.digits[cell] !== 0) continue;
        const wrongCandidates = grid.candidates[cell]! & ~digitBit(Number(solution[cell]));
        if (wrongCandidates !== 0) {
          const lowestBit = wrongCandidates & -wrongCandidates;
          return { kind: "eliminate", eliminations: [{ cell, digits: lowestBit }] };
        }
      }
      return undefined;
    };
    const syntheticTechniques: Technique[] = [
      {
        name: "synthetic single",
        grade: "easy",
        find: (grid) => (phase < 2 ? undefined : techniqueNamed("naked single").find(grid)),
      },
      {
        name: "synthetic medium elimination",
        grade: "medium",
        find: (grid) => {
          if (phase !== 0) return undefined;
          phase = 1;
          return eliminateWrongCandidate(grid);
        },
      },
      {
        name: "synthetic hard elimination",
        grade: "hard",
        find: (grid) => {
          if (phase !== 1) return undefined;
          phase = 2;
          return eliminateWrongCandidate(grid);
        },
      },
    ];

    const solve = solveLikeAPlayer(givens, syntheticTechniques);
    expect(solve.solution).toBe(solution);
    expect(solve.grade).toBe("hard");
    expect(solve.stuckPointsByGrade).toEqual({ easy: 0, medium: 0, hard: 1, expert: 0 });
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

  it("has no grade for a puzzle the techniques can't solve, one with nothing to solve, or bad givens", () => {
    expect(gradePuzzle(TOO_HARD.inkala)).toBeUndefined();
    expect(gradePuzzle(sudokuPuzzle.solution)).toBeUndefined();
    expect(gradePuzzle(`11${"0".repeat(79)}`)).toBeUndefined();
    expect(gradePuzzle("0".repeat(80))).toBeUndefined();
    expect(gradePuzzle(`x${"0".repeat(80)}`)).toBeUndefined();
  });
});
