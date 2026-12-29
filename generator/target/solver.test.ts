import { describe, expect, it } from "vitest";

import { MAX_TARGET, MIN_TARGET } from "../../games/target/puzzle";
import { playTry } from "../../games/target/steps";
import { puzzle803 } from "../../games/target/test-puzzles";
import { solveAllTargets, solveTarget } from "./solver";

/** A slow search that tries every pair of numbers at every turn, as a player could, to check the solver against. */
function parsByTryingEverything(numbers: readonly number[]): Map<number, number> {
  const pars = new Map<number, number>();
  const seen = new Set<string>();
  function explore(made: { value: number; numbersUsed: number }[]) {
    const key = made
      .map(({ value, numbersUsed }) => `${value}:${numbersUsed}`)
      .toSorted()
      .join(",");
    if (seen.has(key)) return;
    seen.add(key);
    for (const { value, numbersUsed } of made) {
      const best = pars.get(value);
      if (value >= MIN_TARGET && value <= MAX_TARGET && (best === undefined || numbersUsed < best)) {
        pars.set(value, numbersUsed);
      }
    }
    for (const [i, first] of made.entries()) {
      for (const [j, second] of made.entries()) {
        if (j <= i) continue;
        const rest = made.filter((_, index) => index !== i && index !== j);
        const [larger, smaller] = first.value >= second.value ? [first, second] : [second, first];
        const numbersUsed = first.numbersUsed + second.numbersUsed;
        const values = [larger.value + smaller.value, larger.value * smaller.value];
        if (larger.value > smaller.value) values.push(larger.value - smaller.value);
        if (larger.value % smaller.value === 0) values.push(larger.value / smaller.value);
        for (const value of values) explore([...rest, { value, numbersUsed }]);
      }
    }
  }
  explore(numbers.map((value) => ({ value, numbersUsed: 1 })));
  return pars;
}

describe("Solving a Target deal", () => {
  it("finds the fewest numbers for a target and a solution that makes it", () => {
    const solved = solveTarget(puzzle803.numbers, 803);

    expect(solved).toEqual({ target: 803, par: 3, solution: puzzle803.solution });
  });

  it.each([[[100, 8, 7, 5, 3, 2]], [[75, 50, 6, 6, 1, 1]]])(
    "finds every target %j can make, with the same pars as trying every move",
    (numbers) => {
      const pars = new Map([...solveAllTargets(numbers)].map(([target, { par }]) => [target, par]));

      expect(pars).toEqual(parsByTryingEverything(numbers));
    },
  );

  it("gives solutions that the game accepts as making the target with par numbers", () => {
    const numbers = [100, 75, 50, 25, 6, 3];
    const refused = [...solveAllTargets(numbers).values()].filter(({ target, par, solution }) => {
      const played = playTry({ numbers, target, par, solution }, solution);
      return !(played.accepted && played.result.value === target && played.result.numbersUsed === par);
    });

    expect(refused).toEqual([]);
  });

  it("finds the same solution solving one target as solving them all", () => {
    const numbers = [10, 9, 8, 7, 6, 5];
    const all = solveAllTargets(numbers);

    expect([...all.keys()].map((target) => solveTarget(numbers, target))).toEqual([...all.values()]);
  });

  it("finds nothing for numbers that can't reach 101", () => {
    expect(solveAllTargets([1, 1, 2, 2, 3, 3]).size).toBe(0);
    expect(solveTarget([1, 1, 2, 2, 3, 3], 101)).toBeUndefined();
  });
});
