import type { GameSlug } from "../games/catalog";
import { fnv1a } from "../games/fnv1a";
import type { CalendarDate } from "../server/shared/calendar-date";

/** A deterministic random number generator: the same seed always gives the same sequence. */
export type Random = () => number;

export function createSeededRandom(seed: string): Random {
  return mulberry32(fnv1a(seed));
}

/** Works out the seed for a game's puzzle on a date. */
export type PuzzleSeeder = (game: GameSlug, date: CalendarDate) => Promise<string>;

/** Warn when a pool (or Sudoku difficulty bucket) has fewer than this many unused entries left after picking. */
export const LOW_POOL_WARNING_THRESHOLD = 90;

/** Thrown when every entry in a game's pool (or Sudoku difficulty bucket) has already been used. */
export class PoolExhaustedError extends Error {
  override name = "PoolExhaustedError";
}

/**
 * Holds the seed secret. Each seed is HMAC-SHA256 of "<game>:<date>" keyed with the secret, as hex, so nobody
 * can work out future puzzles from the source and word lists. Throws if the secret is missing.
 */
export async function createPuzzleSeeder(secret: string): Promise<PuzzleSeeder> {
  // Typed as a string, but a Worker deployed without the secret, or a shell without the variable, has none.
  if (!secret) {
    throw new Error(
      "PUZZLE_SEED_SECRET is not set, so puzzles can't be generated. Locally, copy .dev.vars.example to .dev.vars; " +
        "for the CLI, set it in the environment; in production, use `wrangler secret put PUZZLE_SEED_SECRET`.",
    );
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return async (game, date) => {
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${game}:${date}`));
    return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
  };
}

/** Picks one of the items not in `used`, at random from the seed; undefined if every item has been used. */
export function pickUnused<T>(seed: string, items: readonly T[], used: ReadonlySet<T>): T | undefined {
  const unused = items.filter((item) => !used.has(item));
  return unused[Math.floor(createSeededRandom(seed)() * unused.length)];
}

/**
 * Picks an unused item at random from the seed, warns if fewer than `LOW_POOL_WARNING_THRESHOLD` unused entries remain,
 * and returns undefined if every item has been used.
 */
export function pickUnusedOrWarn<T>(
  seed: string,
  items: readonly T[],
  used: ReadonlySet<T>,
  poolName: string,
): T | undefined {
  const unused = items.filter((item) => !used.has(item));
  if (unused.length === 0) return undefined;
  const picked = unused[Math.floor(createSeededRandom(seed)() * unused.length)];
  const remaining = unused.length - 1;
  if (remaining < LOW_POOL_WARNING_THRESHOLD) {
    console.warn(`Low puzzle pool: ${poolName} has ${remaining} unused entries remaining`);
  }
  return picked;
}

/** A range of whole numbers, both ends included. */
export interface Range {
  min: number;
  max: number;
}

/** A whole number in the range, at random. */
export function between({ min, max }: Range, random: Random): number {
  return min + Math.floor(random() * (max - min + 1));
}

/** One of the items, at random. There must be at least one. */
export function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]!;
}

/** Shuffles the items in place, every order equally likely (Fisher–Yates), and returns them. */
export function shuffled<T>(items: T[], random: Random): T[] {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
  return items;
}

/** `count` of the deck's items drawn at random without putting any back, in the order drawn. */
export function drawFrom<T>(deck: readonly T[], count: number, random: Random): T[] {
  const remaining = [...deck];
  return Array.from({ length: count }, () => remaining.splice(Math.floor(random() * remaining.length), 1)[0]!);
}

function mulberry32(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
