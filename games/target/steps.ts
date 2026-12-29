import type { Operator, Step, TargetPuzzle } from "./puzzle";

/** A number the player can still use in a try: a starting number, or the result of a step. */
export interface WorkingNumber {
  id: number;
  value: number;
  /** How many starting numbers went into it: 1 for a starting number. */
  numbersUsed: number;
}

/** A try being played: the numbers still unused, and the result of its latest step. */
export interface TryInPlay {
  available: readonly WorkingNumber[];
  nextId: number;
  /** The latest step's result; undefined before the first step. */
  latest: WorkingNumber | undefined;
}

export type StepRejection =
  /** The step names a number that doesn't exist yet or has already been used. */
  | "unavailable_number"
  /** The step combines a number with itself. */
  | "same_number"
  /** Subtraction would make zero or a negative number. */
  | "not_positive"
  /** Division would leave a remainder. */
  | "not_whole";

export type StepResult = { accepted: true; tryInPlay: TryInPlay } | { accepted: false; reason: StepRejection };

/** A fresh try: every starting number available, with ids 0–5 in puzzle order. */
export function startTry(puzzle: TargetPuzzle): TryInPlay {
  const available = puzzle.numbers.map((value, id) => ({ id, value, numbersUsed: 1 }));
  return { available, nextId: available.length, latest: undefined };
}

/** Combines two available numbers. Both are used up, and the result becomes available with the next id. */
export function applyStep(tryInPlay: TryInPlay, step: Step): StepResult {
  if (step.left === step.right) return { accepted: false, reason: "same_number" };
  const left = tryInPlay.available.find((number) => number.id === step.left);
  const right = tryInPlay.available.find((number) => number.id === step.right);
  if (!left || !right) return { accepted: false, reason: "unavailable_number" };

  const combined = combine(left.value, step.operator, right.value);
  if (!combined.ok) return { accepted: false, reason: combined.reason };

  const result = { id: tryInPlay.nextId, value: combined.value, numbersUsed: left.numbersUsed + right.numbersUsed };
  const unused = tryInPlay.available.filter((number) => number !== left && number !== right);
  return { accepted: true, tryInPlay: { available: [...unused, result], nextId: result.id + 1, latest: result } };
}

type Combination = { ok: true; value: number } | { ok: false; reason: "not_positive" | "not_whole" };

function combine(left: number, operator: Operator, right: number): Combination {
  switch (operator) {
    case "+":
      return { ok: true, value: left + right };
    case "-":
      return left > right ? { ok: true, value: left - right } : { ok: false, reason: "not_positive" };
    case "*":
      return { ok: true, value: left * right };
    case "/":
      return left % right === 0 ? { ok: true, value: left / right } : { ok: false, reason: "not_whole" };
  }
}

export type TryRejection =
  | StepRejection
  /** A try needs at least one step. */
  | "no_steps"
  /** A try ends as soon as a step makes the target. */
  | "past_target";

/** What a whole try came to: its last step's result and the starting numbers that went into it. */
export interface TryResult {
  value: number;
  numbersUsed: number;
  reachedTarget: boolean;
}

export type PlayedTry =
  | { accepted: true; result: TryResult }
  | { accepted: false; reason: TryRejection; stepIndex?: number };

/** Plays a try's steps in order from the starting numbers. */
export function playTry(puzzle: TargetPuzzle, steps: readonly Step[]): PlayedTry {
  if (steps.length === 0) return { accepted: false, reason: "no_steps" };
  let tryInPlay = startTry(puzzle);
  for (const [stepIndex, step] of steps.entries()) {
    if (tryInPlay.latest?.value === puzzle.target) return { accepted: false, reason: "past_target", stepIndex };
    const played = applyStep(tryInPlay, step);
    if (!played.accepted) return { accepted: false, reason: played.reason, stepIndex };
    tryInPlay = played.tryInPlay;
  }
  const { value, numbersUsed } = tryInPlay.latest!;
  return { accepted: true, result: { value, numbersUsed, reachedTarget: value === puzzle.target } };
}
