/**
 * Counts and sums over plays of a puzzle, such as `players` or `solved`, from which its stats are worked out. A key
 * that isn't there is 0. Tallies add up, so a puzzle's tally is kept up to date by adding what each save changes.
 */
export type PuzzleTally = Readonly<Record<string, number>>;

/**
 * The version of the tally rules: what each play adds to its puzzle's tally. Change it whenever they change, so every
 * stored tally is rebuilt from the plays before it is read again.
 */
export const PUZZLE_TALLY_VERSION = 1;

/** A count in a tally, 0 when it isn't there. */
export function countIn(tally: PuzzleTally, key: string): number {
  return tally[key] ?? 0;
}

/** The tallies added together, leaving out counts that come to 0. */
export function sumOfTallies(tallies: readonly PuzzleTally[]): PuzzleTally {
  const total: Record<string, number> = {};
  for (const tally of tallies) {
    for (const [key, count] of Object.entries(tally)) total[key] = countIn(total, key) + count;
  }
  return withoutZeros(total);
}

/** What changes in a tally when a play's own tally goes from `before` (none for a new play) to `after`. */
export function tallyChange(before: PuzzleTally | undefined, after: PuzzleTally): PuzzleTally {
  const negatedBefore = Object.fromEntries(Object.entries(before ?? {}).map(([key, count]) => [key, -count]));
  return sumOfTallies([negatedBefore, after]);
}

function withoutZeros(tally: Record<string, number>): PuzzleTally {
  return Object.fromEntries(Object.entries(tally).filter(([, count]) => count !== 0));
}
