import type { PublicTargetPuzzle } from "./puzzle";

/** How two numbers combine: `+`, `-`, `*` and `/` in stored data, shown as + − × ÷. */
export type Operator = "+" | "-" | "*" | "/";

export const OPERATORS: readonly Operator[] = ["+", "-", "*", "/"];

/** How each operator is shown, and its name for screen readers. */
export const OPERATOR_SYMBOLS: Readonly<Record<Operator, string>> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
export const OPERATOR_NAMES: Readonly<Record<Operator, string>> = {
  "+": "plus",
  "-": "minus",
  "*": "times",
  "/": "divided by",
};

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
  return isNumberId(left) && isNumberId(right) && OPERATORS.some((known) => known === operator);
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
  | { accepted: true; tryInPlay: TryInPlay; record: StepRecord }
  | { accepted: false; reason: StepRejection };

/** One step as played: the two numbers it combined, what it made, and the numbers there were to pick from. */
export interface StepRecord {
  step: Step;
  left: WorkingNumber;
  right: WorkingNumber;
  made: WorkingNumber;
  /** The numbers still to use just before the step, in the rules' order. */
  availableBefore: readonly WorkingNumber[];
}

/** A fresh try: every starting number available, with ids 0–5 in puzzle order. */
export function startTry(puzzle: PublicTargetPuzzle): TryInPlay {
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
  return {
    accepted: true,
    tryInPlay: { available: [...unused, made], nextId: made.id + 1 },
    record: { step, left, right, made, availableBefore: tryInPlay.available },
  };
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

/** A try stepped through: the numbers still to use after it, and each step as played. */
export interface TryRecord {
  tryInPlay: TryInPlay;
  steps: StepRecord[];
}

export type SteppedTry = { accepted: true; record: TryRecord } | ({ accepted: false } & TryRefusal);

/** Steps through a try from the starting numbers, refusing the first step the rules refuse. No steps is fine here. */
export function stepThrough(puzzle: PublicTargetPuzzle, steps: readonly Step[]): SteppedTry {
  let tryInPlay = startTry(puzzle);
  const records: StepRecord[] = [];
  for (const [stepIndex, step] of steps.entries()) {
    if (records.at(-1)?.made.value === puzzle.target) return { accepted: false, reason: "past_target", stepIndex };
    const played = applyStep(tryInPlay, step);
    if (!played.accepted) return { accepted: false, reason: played.reason, stepIndex };
    tryInPlay = played.tryInPlay;
    records.push(played.record);
  }
  return { accepted: true, record: { tryInPlay, steps: records } };
}

export type PlayedTry = { accepted: true; result: TryResult } | ({ accepted: false } & TryRefusal);

/** Plays a try's steps in order from the starting numbers. */
export function playTry(puzzle: PublicTargetPuzzle, steps: readonly Step[]): PlayedTry {
  const stepped = stepThrough(puzzle, steps);
  if (!stepped.accepted) return stepped;
  const made = stepped.record.steps.at(-1)?.made;
  if (!made) return { accepted: false, reason: "no_steps" };
  return { accepted: true, result: resultOf(puzzle, made) };
}

/** What a try that ends with `made` came to. */
export function resultOf(puzzle: PublicTargetPuzzle, made: WorkingNumber): TryResult {
  return { value: made.value, numbersUsed: made.numbersUsed, reachedTarget: made.value === puzzle.target };
}

/**
 * Steps through a try the rules have already accepted, such as the try in progress, a recorded try or the puzzle's
 * solution. Throws if the rules refuse it, since then something has gone wrong.
 */
export function workThrough(puzzle: PublicTargetPuzzle, steps: readonly Step[]): TryRecord {
  const stepped = stepThrough(puzzle, steps);
  if (!stepped.accepted) throw new Error(`A Target try the rules accepted is now refused (${stepped.reason})`);
  return stepped.record;
}
