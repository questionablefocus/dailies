import { parsePuzzle, repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { playTry } from "../../games/target/steps";
import { isDealable, MAX_PAR, MIN_PAR } from "./pool";
import { solveTarget } from "./solver";

export interface TargetValidationContext {
  usedRepeatKeys: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Target puzzle definition, cheaply enough for a publishing run: a dealable set of
 * numbers, a par from 3 to 5, a solution that makes the target with par numbers, and a deal and target not used
 * before. That par really is the fewest numbers is proven by re-solving the pool in CI (`findPoolPuzzleProblems`).
 */
export function validateTargetPuzzle(definition: unknown, { usedRepeatKeys }: TargetValidationContext): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return ["definition must be six numbers, a target from 101 to 999, a par and solution steps"];
  const problems = findReplayProblems(puzzle);
  if (usedRepeatKeys.has(repeatKeyOf(puzzle))) problems.push(`numbers and target "${repeatKeyOf(puzzle)}" used before`);
  return problems;
}

/** Everything wrong with a pool puzzle, including a par the solver can beat. Too costly for the Worker: CI only. */
export function findPoolPuzzleProblems(puzzle: TargetPuzzle): string[] {
  const problems = findReplayProblems(puzzle);
  const solved = solveTarget(puzzle.numbers, puzzle.target);
  if (!solved) problems.push("the solver can't make the target");
  else if (solved.par !== puzzle.par) problems.push(`par must be ${solved.par}, got ${puzzle.par}`);
  return problems;
}

function findReplayProblems(puzzle: TargetPuzzle): string[] {
  const problems: string[] = [];
  if (!isDealable(puzzle.numbers)) {
    problems.push(`numbers ${puzzle.numbers.join(" ")} can't be dealt: 1–10 at most twice, 25 50 75 100 at most once`);
  }
  if (puzzle.par < MIN_PAR || puzzle.par > MAX_PAR) problems.push(`par ${puzzle.par} is outside ${MIN_PAR}–${MAX_PAR}`);
  const played = playTry(puzzle, puzzle.solution);
  if (!played.accepted) {
    problems.push(`solution step ${(played.stepIndex ?? 0) + 1} is refused: ${played.reason}`);
  } else if (!played.result.reachedTarget) {
    problems.push(`solution makes ${played.result.value}, not ${puzzle.target}`);
  } else if (played.result.numbersUsed !== puzzle.par) {
    problems.push(`solution uses ${played.result.numbersUsed} numbers, not par ${puzzle.par}`);
  }
  return problems;
}
