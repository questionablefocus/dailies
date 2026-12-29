import { MAX_TARGET, MIN_TARGET, type Operator, type Step } from "../../games/target/puzzle";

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

/**
 * Every value each set of starting numbers can make, using each of its numbers exactly once. Multiplying or dividing
 * by 1 is skipped: it makes a value a smaller set already makes, so it never changes a par.
 */
type ValuesBySet = Map<number, Derivation>[];

/**
 * Every target from 101 to 999 the numbers can make, each with its par and one par solution. Exhaustive: every way
 * of combining every set of the numbers is tried, so a target missing from the result can't be made at all.
 */
export function solveAllTargets(numbers: readonly number[]): Map<number, ParSolution> {
  const valuesBySet = findValuesBySet(numbers, setsBySize(numbers.length));
  return parSolutionsFrom(valuesBySet, numbers.length);
}

/** The par and one par solution for a single target; undefined if the numbers can't make it. */
export function solveTarget(numbers: readonly number[], target: number): ParSolution | undefined {
  const valuesBySet: ValuesBySet = [];
  for (const sets of setsBySize(numbers.length)) {
    for (const set of sets) valuesBySet[set] = valuesMadeBy(set, numbers, valuesBySet, false);
    const solvingSet = sets.find((set) => valuesBySet[set]!.has(target));
    if (solvingSet !== undefined) {
      return parSolution({ numbers: solvingSet, value: target }, valuesBySet, numbers.length);
    }
  }
  return undefined;
}

function findValuesBySet(numbers: readonly number[], sets: number[][]): ValuesBySet {
  const valuesBySet: ValuesBySet = [];
  const everyNumber = (1 << numbers.length) - 1;
  for (const set of sets.flat()) {
    // Values from all six numbers can't be combined further, so only possible targets are kept.
    valuesBySet[set] = valuesMadeBy(set, numbers, valuesBySet, set === everyNumber);
  }
  return valuesBySet;
}

/** Every non-empty set of the starting numbers, as bit masks grouped by how many numbers they hold. */
function setsBySize(count: number): number[][] {
  const sets: number[][] = Array.from({ length: count }, () => []);
  for (let set = 1; set < 1 << count; set++) sets[bitCount(set) - 1]!.push(set);
  return sets;
}

function valuesMadeBy(
  set: number,
  numbers: readonly number[],
  valuesBySet: ValuesBySet,
  onlyTargets: boolean,
): Map<number, Derivation> {
  const values = new Map<number, Derivation>();
  if (bitCount(set) === 1) {
    const index = Math.log2(set);
    values.set(numbers[index]!, { kind: "starting", index });
    return values;
  }
  for (const [leftSet, rightSet] of splitsOf(set)) {
    for (const leftValue of valuesBySet[leftSet]!.keys()) {
      for (const rightValue of valuesBySet[rightSet]!.keys()) {
        const left = { numbers: leftSet, value: leftValue };
        const right = { numbers: rightSet, value: rightValue };
        for (const combination of combinationsOf(left, right)) {
          if (onlyTargets && !isPossibleTarget(combination.value)) continue;
          if (!values.has(combination.value)) values.set(combination.value, combination.derivation);
        }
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

/** Every positive whole number two values make, larger value first for subtraction and division. */
function* combinationsOf(first: Made, second: Made): Generator<{ value: number; derivation: Derivation }> {
  const [larger, smaller] = first.value >= second.value ? [first, second] : [second, first];
  const made = (value: number, operator: Operator) => ({
    value,
    derivation: { kind: "combined" as const, left: larger, operator, right: smaller },
  });
  yield made(larger.value + smaller.value, "+");
  if (smaller.value > 1) yield made(larger.value * smaller.value, "*");
  if (larger.value > smaller.value) yield made(larger.value - smaller.value, "-");
  if (smaller.value > 1 && larger.value % smaller.value === 0) yield made(larger.value / smaller.value, "/");
}

function isPossibleTarget(value: number): boolean {
  return value >= MIN_TARGET && value <= MAX_TARGET;
}

/** Sets are visited smallest first, so the first set to make a target makes it with the fewest numbers. */
function parSolutionsFrom(valuesBySet: ValuesBySet, count: number): Map<number, ParSolution> {
  const solutions = new Map<number, ParSolution>();
  for (const set of setsBySize(count).flat()) {
    for (const value of valuesBySet[set]!.keys()) {
      if (isPossibleTarget(value) && !solutions.has(value)) {
        solutions.set(value, parSolution({ numbers: set, value }, valuesBySet, count));
      }
    }
  }
  return solutions;
}

function parSolution(made: Made, valuesBySet: ValuesBySet, startingNumberCount: number): ParSolution {
  return {
    target: made.value,
    par: bitCount(made.numbers),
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

function bitCount(set: number): number {
  let count = 0;
  for (let rest = set; rest > 0; rest &= rest - 1) count++;
  return count;
}
