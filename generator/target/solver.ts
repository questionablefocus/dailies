import { MAX_TARGET, MIN_TARGET } from "../../games/target/puzzle";
import type { Operator, Step } from "../../games/target/steps";
import { popcount } from "../bits";

/** The fewest starting numbers that make a target, and one way to make it with that many. */
export interface ParSolution {
  target: number;
  par: number;
  solution: Step[];
}

/** How a value was made from a set of starting numbers: one starting number, or two smaller sets combined. */
type Derivation =
  | { kind: "starting"; index: number }
  | { kind: "combined"; left: Made; operator: Operator; right: Made };

interface Made {
  /** The starting numbers used, as a bit mask of their indexes. */
  numbers: number;
  value: number;
}

/** Every value each set of starting numbers can make, using each of its numbers exactly once, by set. */
type ValuesBySet = Map<number, Derivation>[];

/**
 * The par solution of every target from 101 to 999 the numbers can make, as they're found. Sets of numbers are tried
 * smallest first, so the first time a target turns up it is made with the fewest numbers. Exhaustive: every way of
 * combining every set is tried, so a target that never turns up can't be made at all.
 */
export function* parSolutions(numbers: readonly number[]): Generator<ParSolution> {
  const valuesBySet: ValuesBySet = [];
  const solvedTargets = new Set<number>();
  const everyNumber = (1 << numbers.length) - 1;
  for (const set of setsSmallestFirst(numbers.length)) {
    // Values from all the numbers can't be combined further, so only possible targets are kept.
    valuesBySet[set] = valuesMadeBy(set, numbers, valuesBySet, set === everyNumber);
    for (const value of valuesBySet[set]!.keys()) {
      if (!isPossibleTarget(value) || solvedTargets.has(value)) continue;
      solvedTargets.add(value);
      yield parSolution({ numbers: set, value }, valuesBySet, numbers.length);
    }
  }
}

/** Every target from 101 to 999 the numbers can make, each with its par and one par solution. */
export function solveAllTargets(numbers: readonly number[]): Map<number, ParSolution> {
  return new Map([...parSolutions(numbers)].map((solved) => [solved.target, solved]));
}

/** The par and one par solution for a single target, stopping once found; undefined if the numbers can't make it. */
export function solveTarget(numbers: readonly number[], target: number): ParSolution | undefined {
  for (const solved of parSolutions(numbers)) {
    if (solved.target === target) return solved;
  }
  return undefined;
}

/** Every non-empty set of the starting numbers, as bit masks, sets of one number first, then two, and so on. */
function setsSmallestFirst(count: number): number[] {
  const sets = Array.from({ length: (1 << count) - 1 }, (_, index) => index + 1);
  return sets.toSorted((first, second) => popcount(first) - popcount(second) || first - second);
}

/**
 * Every value `set` can make by combining its two-way splits using `+`, `*`, `-`, `/` (larger first for `-` and `/`,
 * skipping `* 1` and `/ 1` which never improve a par). Inlines the four operations to avoid generator and object
 * allocations for values that are already recorded or filtered out by `onlyTargets`.
 */
function valuesMadeBy(
  set: number,
  numbers: readonly number[],
  valuesBySet: ValuesBySet,
  onlyTargets: boolean,
): Map<number, Derivation> {
  const values = new Map<number, Derivation>();
  if (popcount(set) === 1) {
    const index = Math.log2(set);
    values.set(numbers[index]!, { kind: "starting", index });
    return values;
  }
  for (const [leftSet, rightSet] of splitsOf(set)) {
    const leftValues = valuesBySet[leftSet]!;
    const rightValues = valuesBySet[rightSet]!;
    for (const leftValue of leftValues.keys()) {
      for (const rightValue of rightValues.keys()) {
        const leftIsLarger = leftValue >= rightValue;
        const largerValue = leftIsLarger ? leftValue : rightValue;
        const smallerValue = leftIsLarger ? rightValue : leftValue;
        const largerSet = leftIsLarger ? leftSet : rightSet;
        const smallerSet = leftIsLarger ? rightSet : leftSet;
        let larger: Made | undefined;
        let smaller: Made | undefined;
        const record = (value: number, operator: Operator) => {
          if (onlyTargets && !isPossibleTarget(value)) return;
          if (values.has(value)) return;
          larger ??= { numbers: largerSet, value: largerValue };
          smaller ??= { numbers: smallerSet, value: smallerValue };
          values.set(value, { kind: "combined", left: larger, operator, right: smaller });
        };
        record(largerValue + smallerValue, "+");
        if (smallerValue > 1) record(largerValue * smallerValue, "*");
        if (largerValue > smallerValue) record(largerValue - smallerValue, "-");
        if (smallerValue > 1 && largerValue % smallerValue === 0) record(largerValue / smallerValue, "/");
      }
    }
  }
  return values;
}

/** Each way to split a set into two non-empty halves, once: the first half holds the set's lowest number. */
function* splitsOf(set: number): Generator<[number, number]> {
  const lowest = set & -set;
  for (let half = (set - 1) & set; half > 0; half = (half - 1) & set) {
    if (half & lowest) yield [half, set ^ half];
  }
}

function isPossibleTarget(value: number): boolean {
  return value >= MIN_TARGET && value <= MAX_TARGET;
}

function parSolution(made: Made, valuesBySet: ValuesBySet, startingNumberCount: number): ParSolution {
  return {
    target: made.value,
    par: popcount(made.numbers),
    solution: stepsToMake(made, valuesBySet, startingNumberCount),
  };
}

/**
 * The steps that make a value, in the order a player would play them. Starting numbers keep their ids (0–5) and each
 * step's result gets the next id, as in the game's rules.
 */
function stepsToMake(made: Made, valuesBySet: ValuesBySet, startingNumberCount: number): Step[] {
  const steps: Step[] = [];

  function idOf({ numbers, value }: Made): number {
    const derivation = valuesBySet[numbers]!.get(value)!;
    if (derivation.kind === "starting") return derivation.index;
    const left = idOf(derivation.left);
    const right = idOf(derivation.right);
    steps.push({ left, operator: derivation.operator, right });
    return startingNumberCount + steps.length - 1;
  }

  idOf(made);
  return steps;
}
