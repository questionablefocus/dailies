/**
 * Counts and sums over plays of a puzzle, such as `players` or `solved`, from which its stats are worked out. A key
 * that isn't there is 0. Tallies add up, so a puzzle's tally is kept up to date by adding what each save changes.
 */
export type PuzzleTally<Key extends string = string> = Readonly<Partial<Record<Key, number>>>;

/** What every game's tally has: players who started the puzzle, and plays that count toward the streak. */
export type TallyKeyEveryGameHas = "players" | "completions";

/** Adds `amount` to a tally's `key`, as plays are counted. */
export type CountInto<Key extends string> = (key: Key, amount: number) => void;

/**
 * The version of the tally rules: what each play adds to its puzzle's tally. Change it whenever they change, so every
 * stored tally is rebuilt from the plays before it is read again. Version 2 rebuilds every tally once after the read
 * path moved onto the tallies, so saves the old Worker made while the first deploy overlapped are counted too.
 */
export const PUZZLE_TALLY_VERSION = 2;

/** A count in a tally, 0 when it isn't there. */
export function countIn<Key extends string>(tally: PuzzleTally<Key>, key: Key): number {
  return tally[key] ?? 0;
}

/** The tally of everything `countAll` counts into one running total, leaving out counts that come to 0. */
export function tallyCountedBy(countAll: (count: CountInto<string>) => void): PuzzleTally {
  const total = new Map<string, number>();
  countAll((key, amount) => {
    if (amount !== 0) total.set(key, (total.get(key) ?? 0) + amount);
  });
  const tally: Record<string, number> = {};
  for (const [key, count] of total) if (count !== 0) tally[key] = count;
  return tally;
}
