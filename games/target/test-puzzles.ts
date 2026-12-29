import type { TargetPuzzle } from "./puzzle";
import type { Operator, Step } from "./steps";

/**
 * Numbers 100 8 7 5 3 2 (ids 0–5) and target 803, par 3: 100 × 8 = 800 (id 6), then 800 + 3 = 803.
 * No two numbers make 803, since the largest product is 800.
 */
export const puzzle803: TargetPuzzle = {
  numbers: [100, 8, 7, 5, 3, 2],
  target: 803,
  par: 3,
  solution: [step(0, "*", 1), step(6, "+", 4)],
};

export function step(left: number, operator: Operator, right: number): Step {
  return { left, operator, right };
}
