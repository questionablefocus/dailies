/** A deterministic random number generator: the same seed always gives the same sequence. */
export type Random = () => number;

export function createSeededRandom(seed: string): Random {
  return mulberry32(hashString(seed));
}

export function puzzleSeed(game: string, date: string): string {
  return `${game}:${date}`;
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
