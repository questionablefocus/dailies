import { boxOf, type Cell, columnOf, GRID_SIZE, rowOf } from "../../games/sudoku/puzzle";
import {
  BOXES,
  type CandidateGrid,
  COLUMNS,
  digitBit,
  digitsIn,
  eliminate,
  PEERS,
  place,
  ROWS,
  sees,
  sizeOf,
  UNITS,
} from "./candidates";

/**
 * One human solving technique: a step that fills a cell or takes candidates out of cells, using only what a player
 * with pencil marks can see. Each returns true once it has made one step, or false if it finds nothing.
 */
export type TechniqueStep = (grid: CandidateGrid) => boolean;

/** An empty cell with only one candidate takes it. */
export const nakedSingle: TechniqueStep = (grid) => {
  for (const [cell, candidates] of grid.candidates.entries()) {
    if (grid.digits[cell] === 0 && sizeOf(candidates) === 1) {
      place(grid, cell, digitsIn(candidates)[0]!);
      return true;
    }
  }
  return false;
};

/** A digit with only one place left in a row, column or box goes there. */
export const hiddenSingle: TechniqueStep = (grid) => {
  for (const unit of UNITS) {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      const places = cellsWith(grid, unit, digit);
      if (places.length === 1) {
        place(grid, places[0]!, digit);
        return true;
      }
    }
  }
  return false;
};

/**
 * Naked pair or triple: n cells of a unit whose candidates between them are only n digits hold those digits, so no
 * other cell of the unit can.
 */
function nakedSubset(size: number): TechniqueStep {
  return (grid) =>
    UNITS.some((unit) => {
      const open = unit.filter((cell) => grid.digits[cell] === 0);
      const small = open.filter((cell) => sizeOf(grid.candidates[cell]!) <= size);
      return [...combinations(small, size)].some((subset) => {
        const digits = subset.reduce((union, cell) => union | grid.candidates[cell]!, 0);
        if (sizeOf(digits) !== size) return false;
        return eliminateFrom(
          grid,
          open.filter((cell) => !subset.includes(cell)),
          digits,
        );
      });
    });
}

/**
 * Hidden pair or triple: n digits whose only places in a unit are the same n cells fill those cells, so those cells
 * can't take any other digit.
 */
function hiddenSubset(size: number): TechniqueStep {
  return (grid) =>
    UNITS.some((unit) => {
      const placesOf = new Map<number, Cell[]>();
      for (let digit = 1; digit <= GRID_SIZE; digit++) {
        const places = cellsWith(grid, unit, digit);
        if (places.length >= 2 && places.length <= size) placesOf.set(digit, places);
      }
      return [...combinations([...placesOf.keys()], size)].some((digits) => {
        const cells = [...new Set(digits.flatMap((digit) => placesOf.get(digit)!))];
        if (cells.length !== size) return false;
        const others = ~digits.reduce((set, digit) => set | digitBit(digit), 0);
        return eliminateFrom(grid, cells, others);
      });
    });
}

export const nakedPair = nakedSubset(2);
export const hiddenPair = hiddenSubset(2);
export const nakedTriple = nakedSubset(3);
export const hiddenTriple = hiddenSubset(3);

/** Pointing: a digit whose places in a box are all in one row (or column) can't go anywhere else in that line. */
export const pointing: TechniqueStep = (grid) =>
  confinedToOneLine(grid, BOXES, [
    { lineOf: rowOf, lines: ROWS },
    { lineOf: columnOf, lines: COLUMNS },
  ]);

/** Box/line reduction: a digit whose places in a row (or column) are all in one box can't go anywhere else in it. */
export const boxLineReduction: TechniqueStep = (grid) =>
  confinedToOneLine(grid, [...ROWS, ...COLUMNS], [{ lineOf: boxOf, lines: BOXES }]);

/**
 * For each unit and digit, if every place for the digit in the unit is in one unit of another kind, the digit goes in
 * the overlap, so it comes out of the rest of that other unit.
 */
function confinedToOneLine(
  grid: CandidateGrid,
  units: readonly (readonly Cell[])[],
  others: readonly { lineOf: (cell: Cell) => number; lines: readonly (readonly Cell[])[] }[],
): boolean {
  for (const unit of units) {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      const places = cellsWith(grid, unit, digit);
      if (places.length < 2) continue;
      for (const { lineOf, lines } of others) {
        const line = lineOf(places[0]!);
        if (!places.every((cell) => lineOf(cell) === line)) continue;
        const outside = lines[line]!.filter((cell) => !unit.includes(cell));
        if (eliminateFrom(grid, outside, digitBit(digit))) return true;
      }
    }
  }
  return false;
}

/**
 * X-wing (2) or swordfish (3): when a digit's places in n rows all lie in the same n columns, the digit fills those
 * columns from these rows, so it comes out of the rest of the columns. The same holds with rows and columns swapped.
 */
function fish(size: number): TechniqueStep {
  return (grid) => {
    for (let digit = 1; digit <= GRID_SIZE; digit++) {
      for (const [bases, covers, coverOf] of [
        [ROWS, COLUMNS, columnOf],
        [COLUMNS, ROWS, rowOf],
      ] as const) {
        const candidateBases = bases
          .map((base) => cellsWith(grid, base, digit))
          .filter((places) => places.length >= 2 && places.length <= size);
        for (const chosen of combinations(candidateBases, size)) {
          const coverLines = new Set(chosen.flat().map(coverOf));
          if (coverLines.size !== size) continue;
          const baseCells = new Set(chosen.flat());
          const outside = [...coverLines].flatMap((line) => covers[line]!.filter((cell) => !baseCells.has(cell)));
          if (eliminateFrom(grid, outside, digitBit(digit))) return true;
        }
      }
    }
    return false;
  };
}

export const xWing = fish(2);
export const swordfish = fish(3);

/**
 * XY-wing: a pivot with candidates {x, y} sees one cell with {x, z} and another with {y, z}. Whichever the pivot takes,
 * one of them is z, so z comes out of every cell that sees both.
 */
export const xyWing: TechniqueStep = (grid) => {
  const pairs = grid.candidates.flatMap((candidates, cell) => (sizeOf(candidates) === 2 ? [cell] : []));
  for (const pivot of pairs) {
    const pivotDigits = grid.candidates[pivot]!;
    const wings = pairs.filter((cell) => sees(pivot, cell) && sizeOf(grid.candidates[cell]! & pivotDigits) === 1);
    for (const [first, second] of combinations(wings, 2)) {
      const firstDigits = grid.candidates[first!]!;
      const secondDigits = grid.candidates[second!]!;
      const shared = firstDigits & secondDigits;
      const coversPivot = ((firstDigits | secondDigits) & pivotDigits) === pivotDigits;
      if (sizeOf(shared) !== 1 || shared & pivotDigits || !coversPivot) continue;
      const seenByBoth = PEERS[first!]!.filter((cell) => cell !== second && sees(cell, second!));
      if (eliminateFrom(grid, seenByBoth, shared)) return true;
    }
  }
  return false;
};

/**
 * Simple colouring: for one digit, link the two places of every unit where it has exactly two, and colour each chain of
 * links in two alternating colours; one colour is the digit's places and the other isn't. A colour that appears twice in
 * one unit is wrong, so the digit comes out of all its cells. A cell outside the chain that sees both colours can't take
 * the digit either.
 */
export const simpleColouring: TechniqueStep = (grid) => {
  for (let digit = 1; digit <= GRID_SIZE; digit++) {
    for (const chain of colouredChains(grid, digit)) {
      const bit = digitBit(digit);
      for (const colour of [0, 1]) {
        const cells = [...chain].filter(([, c]) => c === colour).map(([cell]) => cell);
        const clashes = cells.some((cell) => cells.some((other) => sees(cell, other)));
        if (clashes && eliminateFrom(grid, cells, bit)) return true;
      }
      const outside = grid.candidates.flatMap((candidates, cell) =>
        candidates & bit && !chain.has(cell) ? [cell] : [],
      );
      const trapped = outside.filter((cell) =>
        [0, 1].every((colour) => [...chain].some(([member, c]) => c === colour && sees(cell, member))),
      );
      if (eliminateFrom(grid, trapped, bit)) return true;
    }
  }
  return false;
};

/** Each chain of a digit's conjugate pairs (units where it has exactly two places), as its cells and their colours. */
function colouredChains(grid: CandidateGrid, digit: number): Map<Cell, 0 | 1>[] {
  const links = new Map<Cell, Cell[]>();
  for (const unit of UNITS) {
    const places = cellsWith(grid, unit, digit);
    if (places.length !== 2) continue;
    const [first, second] = places as [Cell, Cell];
    links.set(first, [...(links.get(first) ?? []), second]);
    links.set(second, [...(links.get(second) ?? []), first]);
  }
  const coloured = new Set<Cell>();
  const chains: Map<Cell, 0 | 1>[] = [];
  for (const start of links.keys()) {
    if (coloured.has(start)) continue;
    const chain = new Map<Cell, 0 | 1>([[start, 0]]);
    const queue = [start];
    for (let cell = queue.shift(); cell !== undefined; cell = queue.shift()) {
      coloured.add(cell);
      for (const next of links.get(cell)!) {
        if (chain.has(next)) continue;
        chain.set(next, chain.get(cell) === 0 ? 1 : 0);
        queue.push(next);
      }
    }
    chains.push(chain);
  }
  return chains;
}

function cellsWith(grid: CandidateGrid, cells: readonly Cell[], digit: number): Cell[] {
  return cells.filter((cell) => grid.candidates[cell]! & digitBit(digit));
}

/** Takes digits out of every given cell, saying whether that changed anything. */
function eliminateFrom(grid: CandidateGrid, cells: readonly Cell[], digits: number): boolean {
  let changed = false;
  for (const cell of cells) if (eliminate(grid, cell, digits)) changed = true;
  return changed;
}

/** Every way to choose `size` of the items, in order. */
function* combinations<T>(items: readonly T[], size: number, start = 0): Generator<T[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let index = start; index <= items.length - size; index++) {
    for (const rest of combinations(items, size - 1, index + 1)) yield [items[index]!, ...rest];
  }
}
