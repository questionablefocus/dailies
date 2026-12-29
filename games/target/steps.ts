import type { TargetPuzzle } from "./puzzle";

/** How two numbers combine: `+`, `-`, `*` and `/` in stored data, shown as + − × ÷. */
export type Operator = "+" | "-" | "*" | "/";

export const OPERATORS: readonly Operator[] = ["+", "-", "*", "/"];

/**
 * One step of a try: combine two numbers to make a new one. `left` and `right` are number ids: 0–5 are the puzzle's
 * starting numbers in order, and each step's result gets the next id (6 for the first step, 7 for the second, …).
 */
export interface Step {
  left: number;
  operator: Operator;
  right: number;
}

/** Six numbers can be combined at most five times. */
export const MAX_STEPS_PER_TRY = 5;

/** A try's steps: at least one, and no more than six numbers allow. */
export function isStepList(value: unknown): value is Step[] {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_STEPS_PER_TRY && value.every(isStepShaped);
}

function isStepShaped(value: unknown): value is Step {
  if (typeof value !== "object" || value === null) return false;
  const { left, operator, right } = value as Record<string, unknown>;
  return isNumberId(left) && isNumberId(right) && OPERATORS.includes(operator as Operator);
}

function isNumberId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** Only the step's own fields, so nothing else a client sent is kept. */
export function normaliseStep({ left, operator, right }: Step): Step {
  return { left, operator, right };
}

export function sameStep(first: Step, second: Step): boolean {
  return first.left === second.left && first.operator === second.operator && first.right === second.right;
}

/** A number the player can still use in a try: a starting number, or the result of a step. */
export interface WorkingNumber {
  id: number;
  value: number;
  /** How many starting numbers went into it: 1 for a starting number. */
  numbersUsed: number;
}

/** A try being played: the numbers still unused, and the id the next step's result gets. */
export interface TryInPlay {
  available: readonly WorkingNumber[];
  nextId: number;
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

export type StepResult =
  | { accepted: true; tryInPlay: TryInPlay; made: WorkingNumber }
  | { accepted: false; reason: StepRejection };

/** A fresh try: every starting number available, with ids 0–5 in puzzle order. */
export function startTry(puzzle: TargetPuzzle): TryInPlay {
  const available = puzzle.numbers.map((value, id) => ({ id, value, numbersUsed: 1 }));
  return { available, nextId: available.length };
}

/** Combines two available numbers. Both are used up, and the result becomes available with the next id. */
export function applyStep(tryInPlay: TryInPlay, step: Step): StepResult {
  if (step.left === step.right) return { accepted: false, reason: "same_number" };
  const left = tryInPlay.available.find((number) => number.id === step.left);
  const right = tryInPlay.available.find((number) => number.id === step.right);
  if (!left || !right) return { accepted: false, reason: "unavailable_number" };

  const combined = combine(left.value, step.operator, right.value);
  if (!combined.ok) return { accepted: false, reason: combined.reason };

  const made = { id: tryInPlay.nextId, value: combined.value, numbersUsed: left.numbersUsed + right.numbersUsed };
  const unused = tryInPlay.available.filter((number) => number !== left && number !== right);
  return { accepted: true, tryInPlay: { available: [...unused, made], nextId: made.id + 1 }, made };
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

/** What a whole try came to: its last step's result and the starting numbers that went into it. */
export interface TryResult {
  value: number;
  numbersUsed: number;
  reachedTarget: boolean;
}

export type TryRefusal =
  /** A try needs at least one step. */
  | { reason: "no_steps" }
  /** A step was refused, or came after a step that made the target (a try ends there). */
  | { reason: StepRejection | "past_target"; stepIndex: number };

export type PlayedTry = { accepted: true; result: TryResult } | ({ accepted: false } & TryRefusal);

/** Plays a try's steps in order from the starting numbers. */
export function playTry(puzzle: TargetPuzzle, steps: readonly Step[]): PlayedTry {
  const [firstStep, ...laterSteps] = steps;
  if (!firstStep) return { accepted: false, reason: "no_steps" };
  let played = applyStep(startTry(puzzle), firstStep);
  if (!played.accepted) return { accepted: false, reason: played.reason, stepIndex: 0 };
  for (const [laterIndex, step] of laterSteps.entries()) {
    const stepIndex = laterIndex + 1;
    if (played.made.value === puzzle.target) return { accepted: false, reason: "past_target", stepIndex };
    const next = applyStep(played.tryInPlay, step);
    if (!next.accepted) return { accepted: false, reason: next.reason, stepIndex };
    played = next;
  }
  const { value, numbersUsed } = played.made;
  return { accepted: true, result: { value, numbersUsed, reachedTarget: value === puzzle.target } };
}
