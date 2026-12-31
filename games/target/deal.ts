import { NUMBER_COUNT } from "./puzzle";

/** Small numbers: 1 to 10, each at most twice in a deal. */
export const SMALL_NUMBERS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const MAX_COPIES_OF_SMALL_NUMBER = 2;
/** Large numbers: up to four of these, each at most once. */
export const LARGE_NUMBERS: readonly number[] = [25, 50, 75, 100];

/** Whether a puzzle's numbers could have been dealt: six numbers, 1–10 at most twice, large ones at most once. */
export function isDealable(numbers: readonly number[]): boolean {
  if (numbers.length !== NUMBER_COUNT) return false;
  const copies = new Map<number, number>();
  for (const number of numbers) copies.set(number, (copies.get(number) ?? 0) + 1);
  return [...copies].every(([number, count]) => {
    if (SMALL_NUMBERS.includes(number)) return count <= MAX_COPIES_OF_SMALL_NUMBER;
    return LARGE_NUMBERS.includes(number) && count === 1;
  });
}
