import {
  applyOperator,
  bankOf,
  blankIndexOf,
  type Cell,
  equationsOf,
  isGridNumber,
  type NumberCrossPuzzle,
  numberAt,
  type Operator,
} from "../../games/number-cross/puzzle";

/** An equation as the solver sees it: its three number cells, as indexes into the solver's values. */
interface SolverEquation {
  numbers: readonly [number, number, number];
  operator: Operator;
}

/** What the solver knows of each number cell, by index (`row * width + column`): its number, or undefined if open. */
type Values = (number | undefined)[];

/** How many unused copies of each number the bank has. */
type Bank = Map<number, number>;

interface Solving {
  equations: SolverEquation[];
  /** Each blank's index into `values`, in `puzzle.blanks` order. */
  blanks: number[];
  /** The equations through each of `blanks`, by its index into `values`. */
  equationsThroughBlank: Map<number, SolverEquation[]>;
  values: Values;
  bank: Bank;
}

/**
 * How many ways there are of putting the bank's numbers in the blanks so every equation is true, counting up to
 * `limit` (2 is enough to tell one solution from more). An equation with one open number settles it; otherwise the
 * search tries each bank number in an open cell of the equation with the fewest open numbers. Equal numbers swapped
 * between blanks are the same way, counted once.
 */
export function countSolutions(puzzle: NumberCrossPuzzle, limit = 2): number {
  const { equations, values, bank } = startSolving(puzzle);
  return countFrom(equations, values, bank, limit);
}

function countFrom(equations: readonly SolverEquation[], values: Values, bank: Bank, limit: number): number {
  if (!settleSingleOpenNumbers(equations, values, bank)) return 0;
  const open = fewestOpen(equations, values);
  if (!open) return 1;
  const cell = open.numbers.find((index) => values[index] === undefined)!;
  let count = 0;
  for (const number of numbersLeftIn(bank)) {
    const nextValues = [...values];
    const nextBank = new Map(bank);
    place(nextValues, nextBank, cell, number);
    count += countFrom(equations, nextValues, nextBank, limit - count);
    if (count >= limit) break;
  }
  return count;
}

/**
 * Solves the puzzle the way the plan promises a player can, without guessing, and returns the blanks' numbers in
 * `puzzle.blanks` order, or undefined if this gets stuck. Repeatedly: work out which bank numbers each blank could
 * take, a number being possible when every equation through the blank can still be made true with the numbers left in
 * the bank (each equation on its own); then place a number in a blank that can take only that number, or, when a
 * number can go in exactly as many blanks as the bank has copies of it, in each of those blanks.
 */
export function solveByDeduction(puzzle: NumberCrossPuzzle): number[] | undefined {
  const solving = startSolving(puzzle);
  const { values, bank } = solving;
  for (let open = openBlanks(solving); open.length > 0; open = openBlanks(solving)) {
    const candidates = new Map(open.map((blank) => [blank, candidatesFor(solving, blank)]));
    const single = open.find((blank) => candidates.get(blank)!.length === 1);
    if (single !== undefined) {
      place(values, bank, single, candidates.get(single)![0]!);
      continue;
    }
    const onlyPlaces = numbersLeftIn(bank)
      .map((number) => ({ number, blanks: open.filter((blank) => candidates.get(blank)!.includes(number)) }))
      .find(({ number, blanks }) => blanks.length === bank.get(number));
    if (!onlyPlaces) return undefined;
    for (const blank of onlyPlaces.blanks) place(values, bank, blank, onlyPlaces.number);
  }
  return solving.blanks.map((blank) => values[blank]!);
}

function startSolving(puzzle: NumberCrossPuzzle): Solving {
  const width = puzzle.grid.length;
  const indexOf = ([row, column]: Cell) => row * width + column;
  const values: Values = Array.from({ length: width * width }, (_, index) => {
    const cell: Cell = [Math.floor(index / width), index % width];
    const square = puzzle.grid[cell[0]]![cell[1]];
    return typeof square === "number" && blankIndexOf(puzzle, cell) === undefined ? numberAt(puzzle, cell) : undefined;
  });
  const equations = equationsOf(puzzle).map(({ numbers, operator }): SolverEquation => ({
    numbers: [indexOf(numbers[0]), indexOf(numbers[1]), indexOf(numbers[2])],
    operator,
  }));
  const blanks = puzzle.blanks.map(indexOf);
  const equationsThroughBlank = new Map(
    blanks.map((blank) => [blank, equations.filter((equation) => equation.numbers.includes(blank))]),
  );
  const bank: Bank = new Map();
  for (const number of bankOf(puzzle)) bank.set(number, (bank.get(number) ?? 0) + 1);
  return { equations, blanks, equationsThroughBlank, values, bank };
}

function openBlanks({ blanks, values }: Solving): number[] {
  return blanks.filter((blank) => values[blank] === undefined);
}

/** The bank numbers a blank could take: each equation through it can still be made true with what's left. */
function candidatesFor({ equationsThroughBlank, values, bank }: Solving, blank: number): number[] {
  return numbersLeftIn(bank).filter((number) => {
    const tryValues = [...values];
    const tryBank = new Map(bank);
    place(tryValues, tryBank, blank, number);
    return equationsThroughBlank.get(blank)!.every((equation) => canBeMadeTrue(equation, tryValues, tryBank));
  });
}

/** True when the bank can fill the equation's open numbers so it holds (the last open number is worked out). */
function canBeMadeTrue(equation: SolverEquation, values: Values, bank: Bank): boolean {
  const open = equation.numbers.filter((index) => values[index] === undefined);
  if (open.length === 0) return holds(equation, values);
  if (open.length === 1) {
    const needed = numberNeeded(equation, values, open[0]!);
    return needed !== undefined && (bank.get(needed) ?? 0) > 0;
  }
  return numbersLeftIn(bank).some((number) => {
    const tryValues = [...values];
    const tryBank = new Map(bank);
    place(tryValues, tryBank, open[0]!, number);
    return canBeMadeTrue(equation, tryValues, tryBank);
  });
}

/**
 * Fills in every number an equation with one open number settles, until none is left; false if an equation can't
 * hold (its settled number isn't a grid number or isn't in the bank, or a full equation is false).
 */
function settleSingleOpenNumbers(equations: readonly SolverEquation[], values: Values, bank: Bank): boolean {
  for (let settled = true; settled;) {
    settled = false;
    for (const equation of equations) {
      const open = equation.numbers.filter((index) => values[index] === undefined);
      if (open.length === 0 && !holds(equation, values)) return false;
      if (open.length !== 1) continue;
      const needed = numberNeeded(equation, values, open[0]!);
      if (needed === undefined || (bank.get(needed) ?? 0) === 0) return false;
      place(values, bank, open[0]!, needed);
      settled = true;
    }
  }
  return true;
}

function fewestOpen(equations: readonly SolverEquation[], values: Values): SolverEquation | undefined {
  let fewest: SolverEquation | undefined;
  let fewestCount = Number.POSITIVE_INFINITY;
  for (const equation of equations) {
    const count = equation.numbers.filter((index) => values[index] === undefined).length;
    if (count > 0 && count < fewestCount) [fewest, fewestCount] = [equation, count];
  }
  return fewest;
}

/** The number the one open cell of `a op b = c` must hold for it to be true, if that's a grid number. */
function numberNeeded(
  { numbers: [a, b, c], operator }: SolverEquation,
  values: Values,
  open: number,
): number | undefined {
  const [left, right, result] = [values[a]!, values[b]!, values[c]!];
  const needed =
    open === c
      ? applyOperator(left, operator, right)
      : open === a
        ? leftOperandFor(operator, right, result)
        : rightOperandFor(operator, left, result);
  return isGridNumber(needed) ? needed : undefined;
}

/** The `a` that makes `a op right = result`. */
function leftOperandFor(operator: Operator, right: number, result: number): number {
  switch (operator) {
    case "+":
      return result - right;
    case "-":
      return result + right;
    case "*":
      return result / right;
    case "/":
      return result * right;
  }
}

/** The `b` that makes `left op b = result`. */
function rightOperandFor(operator: Operator, left: number, result: number): number {
  switch (operator) {
    case "+":
      return result - left;
    case "-":
      return left - result;
    case "*":
      return result / left;
    case "/":
      return left / result;
  }
}

function holds({ numbers: [a, b, c], operator }: SolverEquation, values: Values): boolean {
  return applyOperator(values[a]!, operator, values[b]!) === values[c];
}

function numbersLeftIn(bank: Bank): number[] {
  return [...bank.entries()].filter(([, copies]) => copies > 0).map(([number]) => number);
}

function place(values: Values, bank: Bank, index: number, number: number) {
  values[index] = number;
  bank.set(number, bank.get(number)! - 1);
}
