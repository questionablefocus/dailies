import type { GameSlug } from "../games/catalog";
import type { CalendarDate } from "../server/shared/calendar-date";

/** A deterministic random number generator: the same seed always gives the same sequence. */
export type Random = () => number;

export function createSeededRandom(seed: string): Random {
  return mulberry32(hashString(seed));
}

/** Works out the seed for a game's puzzle on a date. */
export type PuzzleSeeder = (game: GameSlug, date: CalendarDate) => Promise<string>;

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

/** Yields the items in a random order, shuffling only as far as the caller reads. */
export function* inRandomOrder<T>(items: readonly T[], random: Random): Generator<T> {
  const remaining = [...items];
  for (let end = remaining.length - 1; end >= 0; end--) {
    const picked = Math.floor(random() * (end + 1));
    [remaining[picked], remaining[end]] = [remaining[end] as T, remaining[picked] as T];
    yield remaining[end] as T;
  }
}

/** FNV-1a, 32-bit. */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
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
