import { isDealable } from "../../games/target/deal";
import { parsePuzzle, repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";
import { playTry, sameStep } from "../../games/target/steps";
import type { TargetPool } from "./pool";

/** How hard a published puzzle may be: its par, the fewest numbers that make the target. */
export const MIN_PAR = 3;
export const MAX_PAR = 5;

export const SHAPE_PROBLEM =
  "definition must be six numbers up to 100, a target from 101 to 999, a par and solution steps";

export interface TargetValidationContext {
  usedRepeatKeys: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Target puzzle definition, cheaply enough for a publishing run: its shape, then the
 * problems in `findPublishingProblems`, and a deal and target not used before. That the par really is the fewest
 * numbers is proven when the pool is re-solved in CI.
 */
export function validateTargetPuzzle(definition: unknown, { usedRepeatKeys }: TargetValidationContext): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  return validateParsedTargetPuzzle(puzzle, repeatKeyOf(puzzle), usedRepeatKeys);
}

function validateParsedTargetPuzzle(
  puzzle: TargetPuzzle,
  repeatKey: string,
  usedRepeatKeys: ReadonlySet<string>,
): string[] {
  const problems = findPublishingProblems(puzzle);
  if (usedRepeatKeys.has(repeatKey)) problems.push(`numbers and target "${repeatKey}" used before`);
  return problems;
}

/** Numbers that could have been dealt, a par from 3 to 5, and a solution that makes the target with par numbers. */
export function findPublishingProblems(puzzle: TargetPuzzle): string[] {
  const problems: string[] = [];
  if (!isDealable(puzzle.numbers)) {
    problems.push(`numbers ${puzzle.numbers.join(" ")} can't be dealt: 1–10 at most twice, 25 50 75 100 at most once`);
  }
  if (puzzle.par < MIN_PAR || puzzle.par > MAX_PAR) problems.push(`par ${puzzle.par} is outside ${MIN_PAR}–${MAX_PAR}`);
  const played = playTry(puzzle, puzzle.solution);
  if (!played.accepted) {
    const step = played.reason === "no_steps" ? "" : ` step ${played.stepIndex + 1}`;
    problems.push(`solution${step} is refused: ${played.reason}`);
  } else if (!played.result.reachedTarget) {
    problems.push(`solution makes ${played.result.value}, not ${puzzle.target}`);
  } else if (played.result.numbersUsed !== puzzle.par) {
    problems.push(`solution uses ${played.result.numbersUsed} numbers, not par ${puzzle.par}`);
  }
  return problems;
}

/**
 * Lists everything wrong with a Target puzzle definition for publishing: `validateTargetPuzzle`, and that it is exactly
 * the pool's puzzle for its numbers and target, whose par CI has proven by re-solving.
 */
export function validateTargetPuzzleFromPool(
  definition: unknown,
  { pool, usedRepeatKeys }: TargetValidationContext & { pool: TargetPool },
): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const repeatKey = repeatKeyOf(puzzle);
  const problems = validateParsedTargetPuzzle(puzzle, repeatKey, usedRepeatKeys);
  if (problems.length > 0) return problems;
  const poolPuzzle = pool.puzzleFor(repeatKey);
  if (!poolPuzzle) return [`numbers and target "${repeatKey}" aren't in the puzzle pool`];
  return isSamePuzzle(puzzle, poolPuzzle) ? [] : [`must be the pool's puzzle for "${repeatKey}"`];
}

function isSamePuzzle(puzzle: TargetPuzzle, other: TargetPuzzle): boolean {
  return (
    puzzle.numbers.every((number, index) => other.numbers[index] === number) &&
    puzzle.par === other.par &&
    puzzle.solution.length === other.solution.length &&
    puzzle.solution.every((step, index) => {
      const otherStep = other.solution[index];
      return otherStep !== undefined && sameStep(step, otherStep);
    })
  );
}
