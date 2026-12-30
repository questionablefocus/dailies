import { boxOf, type Cell, columnOf, GRID_SIZE, rowOf } from "../../games/sudoku/puzzle";
import {
  BOXES,
  type CandidateGrid,
  COLUMNS,
  digitBit,
  digitsIn,
  type DigitSet,
  PEERS,
  ROWS,
  sees,
  sizeOf,
  UNITS,
} from "./candidates";

/** What one step of a technique works out: digits to place, or candidates to take out of cells. */
export type Step =
  | { kind: "place"; cell: Cell; digit: number }
  | { kind: "eliminate"; eliminations: readonly { cell: Cell; digits: DigitSet }[] };

/**
 * One human solving technique: finds a step using only what a player with pencil marks can see, without changing the
 * grid, or undefined if it finds nothing. A step always changes the grid: it places a digit or takes out at least one
 * candidate a cell still has.
 */
export type FindStep = (grid: Readonly<CandidateGrid>) => Step | undefined;

/** An empty cell with only one candidate takes it. */
export const nakedSingle: FindStep = (grid) => {
  for (const [cell, candidates] of grid.candidates.entries()) {
    if (grid.digits[cell] === 0 && sizeOf(candidates) === 1) {
      return { kind: "place", cell, digit: digitsIn(candidates)[0]! };
    }
  }
  return undefined;
};

/** A digit with only one place left in a row, column or box goes there. */
export const hiddenSingle: FindStep = (grid) => {
  for (const unit of UNITS) {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      const places = placesOf(grid, unit, digit);
      if (places.length === 1) return { kind: "place", cell: places[0]!, digit };
    }
  }
  return undefined;
};

/**
 * Naked pair or triple: n cells of a unit whose candidates between them are only n digits hold those digits, so no
 * other cell of the unit can.
 */
function nakedSubset(size: number): FindStep {
  return (grid) => {
    for (const unit of UNITS) {
      const open = unit.filter((cell) => grid.digits[cell] === 0);
      const small = open.filter((cell) => sizeOf(grid.candidates[cell]!) <= size);
      for (const subset of combinations(small, size)) {
        const digits = subset.reduce((union, cell) => union | grid.candidates[cell]!, 0);
        if (sizeOf(digits) !== size) continue;
        const step = eliminating(
          grid,
          open.filter((cell) => !subset.includes(cell)),
          digits,
        );
        if (step) return step;
      }
    }
    return undefined;
  };
}

/**
 * Hidden pair or triple: n digits whose only places in a unit are the same n cells fill those cells, so those cells
 * can't take any other digit.
 */
function hiddenSubset(size: number): FindStep {
  return (grid) => {
    for (const unit of UNITS) {
      const placesByDigit = new Map<number, Cell[]>();
      for (let digit = 1; digit <= GRID_SIZE; digit++) {
        const places = placesOf(grid, unit, digit);
        if (places.length >= 2 && places.length <= size) placesByDigit.set(digit, places);
      }
      for (const digits of combinations([...placesByDigit.keys()], size)) {
        const cells = [...new Set(digits.flatMap((digit) => placesByDigit.get(digit)!))];
        if (cells.length !== size) continue;
        const kept = digits.reduce((set, digit) => set | digitBit(digit), 0);
        const step = eliminating(grid, cells, ~kept);
        if (step) return step;
      }
    }
    return undefined;
  };
}

export const nakedPair = nakedSubset(2);
export const hiddenPair = hiddenSubset(2);
export const nakedTriple = nakedSubset(3);
export const hiddenTriple = hiddenSubset(3);

/** Lines of one kind (rows, columns or boxes) and which of them each cell is in. */
interface LineKind {
  lineOf: (cell: Cell) => number;
  lines: readonly (readonly Cell[])[];
}

const ROW_LINES: LineKind = { lineOf: rowOf, lines: ROWS };
const COLUMN_LINES: LineKind = { lineOf: columnOf, lines: COLUMNS };
const BOX_LINES: LineKind = { lineOf: boxOf, lines: BOXES };

/** Pointing: a digit whose places in a box are all in one row (or column) can't go anywhere else in that line. */
export const pointing: FindStep = (grid) => confinedToOneLine(grid, BOXES, [ROW_LINES, COLUMN_LINES]);

/** Box/line reduction: a digit whose places in a row (or column) are all in one box can't go anywhere else in it. */
export const boxLineReduction: FindStep = (grid) => confinedToOneLine(grid, [...ROWS, ...COLUMNS], [BOX_LINES]);

/**
 * For each unit and digit, if every place for the digit in the unit is in one line of another kind, the digit goes in
 * the overlap, so it comes out of the rest of that line.
 */
function confinedToOneLine(
  grid: Readonly<CandidateGrid>,
  units: readonly (readonly Cell[])[],
  others: readonly LineKind[],
): Step | undefined {
  for (const unit of units) {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      const places = placesOf(grid, unit, digit);
      if (places.length < 2) continue;
      for (const { lineOf, lines } of others) {
        const line = lineOf(places[0]!);
        if (!places.every((cell) => lineOf(cell) === line)) continue;
        const step = eliminating(
          grid,
          lines[line]!.filter((cell) => !unit.includes(cell)),
          digitBit(digit),
        );
        if (step) return step;
      }
    }
  }
  return undefined;
}

/**
 * X-wing (2) or swordfish (3): when a digit's places in n rows all lie in the same n columns, the digit fills those
 * columns from these rows, so it comes out of the rest of the columns. The same holds with rows and columns swapped.
 */
function fish(size: number): FindStep {
  return (grid) => {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      for (const [bases, covers] of [
        [ROW_LINES, COLUMN_LINES],
        [COLUMN_LINES, ROW_LINES],
      ] as const) {
        const baseLines = bases.lines
          .map((line) => placesOf(grid, line, digit))
          .filter((places) => places.length >= 2 && places.length <= size);
        for (const chosen of combinations(baseLines, size)) {
          const baseCells = new Set(chosen.flat());
          const coverLines = new Set([...baseCells].map(covers.lineOf));
          if (coverLines.size !== size) continue;
          const outside = [...coverLines].flatMap((line) => covers.lines[line]!.filter((cell) => !baseCells.has(cell)));
          const step = eliminating(grid, outside, digitBit(digit));
          if (step) return step;
        }
      }
    }
    return undefined;
  };
}

export const xWing = fish(2);
export const swordfish = fish(3);

/**
 * XY-wing: a pivot with candidates {x, y} sees one cell with {x, z} and another with {y, z}. Whichever the pivot takes,
 * one of them is z, so z comes out of every cell that sees both.
 */
export const xyWing: FindStep = (grid) => {
  const pairCells = grid.candidates.flatMap((candidates, cell) => (sizeOf(candidates) === 2 ? [cell] : []));
  for (const pivot of pairCells) {
    const pivotDigits = grid.candidates[pivot]!;
    const wings = pairCells.filter((cell) => sees(pivot, cell) && sizeOf(grid.candidates[cell]! & pivotDigits) === 1);
    for (const [first, second] of combinations(wings, 2)) {
      const shared = grid.candidates[first]! & grid.candidates[second]!;
      // Each wing shares one digit with the pivot; they share z, which the pivot hasn't, so they share different ones.
      if (sizeOf(shared) !== 1 || shared & pivotDigits) continue;
      const step = eliminating(
        grid,
        PEERS[first]!.filter((cell) => cell !== second && sees(cell, second)),
        shared,
      );
      if (step) return step;
    }
  }
  return undefined;
};

/**
 * Simple colouring: for one digit, link the two places of every unit where it has exactly two, and colour each chain of
 * links in two alternating colours; one colour is the digit's places and the other isn't.
 */
export const simpleColouring: FindStep = (grid) => colourWrap(grid) ?? colourTrap(grid);

/** Colour wrap: a colour that appears twice in one unit is wrong, so the digit comes out of all its cells. */
export const colourWrap: FindStep = (grid) => {
  for (let digit = 1; digit <= GRID_SIZE; digit++) {
    for (const chain of colouredChains(grid, digit)) {
      for (const cells of [chain.colourOf(0), chain.colourOf(1)]) {
        if (!cells.some((cell) => cells.some((other) => sees(cell, other)))) continue;
        const step = eliminating(grid, cells, digitBit(digit));
        if (step) return step;
      }
    }
  }
  return undefined;
};

/** Colour trap: a cell outside the chain that sees both colours can't take the digit, whichever colour is right. */
export const colourTrap: FindStep = (grid) => {
  for (let digit = 1; digit <= GRID_SIZE; digit++) {
    const candidatesOfDigit = grid.candidates.flatMap((candidates, cell) =>
      candidates & digitBit(digit) ? [cell] : [],
    );
    for (const chain of colouredChains(grid, digit)) {
      const [colourA, colourB] = [chain.colourOf(0), chain.colourOf(1)];
      const trapped = candidatesOfDigit.filter(
        (cell) =>
          !chain.colours.has(cell) &&
          colourA.some((member) => sees(cell, member)) &&
          colourB.some((member) => sees(cell, member)),
      );
      const step = eliminating(grid, trapped, digitBit(digit));
      if (step) return step;
    }
  }
  return undefined;
};

interface ColouredChain {
  colours: ReadonlyMap<Cell, 0 | 1>;
  colourOf(colour: 0 | 1): Cell[];
}

/** Each chain of a digit's conjugate pairs (units where it has exactly two places), with its cells' colours. */
function colouredChains(grid: Readonly<CandidateGrid>, digit: number): ColouredChain[] {
  const links = new Map<Cell, Cell[]>();
  for (const unit of UNITS) {
    const places = placesOf(grid, unit, digit);
    if (places.length !== 2) continue;
    const [first, second] = places as [Cell, Cell];
    links.set(first, [...(links.get(first) ?? []), second]);
    links.set(second, [...(links.get(second) ?? []), first]);
  }
  const chains: ColouredChain[] = [];
  const coloured = new Set<Cell>();
  for (const start of links.keys()) {
    if (coloured.has(start)) continue;
    const colours = new Map<Cell, 0 | 1>([[start, 0]]);
    const queue = [start];
    while (queue.length > 0) {
      const cell = queue.shift()!;
      coloured.add(cell);
      for (const next of links.get(cell)!) {
        if (colours.has(next)) continue;
        colours.set(next, colours.get(cell) === 0 ? 1 : 0);
        queue.push(next);
      }
    }
    chains.push({
      colours,
      colourOf: (colour) => [...colours].filter(([, c]) => c === colour).map(([cell]) => cell),
    });
  }
  return chains;
}

function placesOf(grid: Readonly<CandidateGrid>, cells: readonly Cell[], digit: number): Cell[] {
  return cells.filter((cell) => grid.candidates[cell]! & digitBit(digit));
}

/** The step taking digits out of the cells that still have any of them, or undefined if none do. */
function eliminating(grid: Readonly<CandidateGrid>, cells: readonly Cell[], digits: DigitSet): Step | undefined {
  const eliminations = cells
    .map((cell) => ({ cell, digits: grid.candidates[cell]! & digits }))
    .filter((elimination) => elimination.digits !== 0);
  return eliminations.length > 0 ? { kind: "eliminate", eliminations } : undefined;
}

/** N items of type T as a tuple, such as `[T, T]`, when N is a known number. */
type Tuple<T, N extends number, Built extends T[] = []> = number extends N
  ? T[]
  : Built["length"] extends N
    ? Built
    : Tuple<T, N, [...Built, T]>;

/** Every way to choose `size` of the items, in order. */
function* combinations<T, N extends number>(items: readonly T[], size: N, start = 0): Generator<Tuple<T, N>> {
  if (size === 0) {
    yield [] as unknown as Tuple<T, N>;
    return;
  }
  for (let index = start; index <= items.length - size; index++) {
    for (const rest of combinations(items, size - 1, index + 1)) {
      yield [items[index]!, ...(rest as T[])] as unknown as Tuple<T, N>;
    }
  }
}
