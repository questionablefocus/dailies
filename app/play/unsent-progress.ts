import type { GameSlug } from "../../games/catalog";
import { type CalendarDate, isCalendarDate } from "../../server/shared/calendar-date";

export interface PuzzleRef {
  game: GameSlug;
  date: CalendarDate;
}

/** Progress the server hasn't confirmed yet, with the player's local date when they made it. */
export interface UnsentProgress {
  progress: unknown;
  localDate: CalendarDate;
}

const KEY_PREFIX = "dailies:unsent-progress";

export function unsentProgressStorageKey({ game, date }: PuzzleRef): string {
  return `${KEY_PREFIX}:${game}:${date}`;
}

/**
 * Progress on a puzzle kept in this browser until the server confirms it, so play survives reloads and going offline:
 * a queue with the latest progress made on each local date, in the order it was made. Progress made before midnight is sent with
 * its own date, so it still counts as played on the day. A queue that can't be read is removed.
 */
export function readUnsentProgress(puzzle: PuzzleRef): UnsentProgress[] {
  const stored = storage.get(unsentProgressStorageKey(puzzle));
  if (stored === undefined) return [];
  const queue = parseQueue(stored);
  if (!queue) storage.remove(unsentProgressStorageKey(puzzle));
  return queue ?? [];
}

/** The latest unsent progress on a puzzle, if there is any. */
export function latestUnsentProgress(puzzle: PuzzleRef): UnsentProgress | undefined {
  return readUnsentProgress(puzzle).at(-1);
}

/** Queues progress made on `localDate`, replacing any unsent progress made earlier the same day. */
export function queueUnsentProgress(puzzle: PuzzleRef, unsent: UnsentProgress): void {
  const queue = readUnsentProgress(puzzle).filter((queued) => queued.localDate !== unsent.localDate);
  writeQueue(puzzle, [...queue, unsent]);
}

/** Removes progress the server has settled, unless newer progress made the same day replaced it meanwhile. */
export function settleUnsentProgress(puzzle: PuzzleRef, settled: UnsentProgress): void {
  removeUnsentProgress(puzzle, settled);
}

/** Removes unsent progress that isn't valid progress on the puzzle, so it's never sent. */
export function discardUnsentProgress(puzzle: PuzzleRef, unreadable: UnsentProgress): void {
  removeUnsentProgress(puzzle, unreadable);
}

function removeUnsentProgress(puzzle: PuzzleRef, removed: UnsentProgress): void {
  const removedProgress = JSON.stringify(removed.progress);
  writeQueue(
    puzzle,
    readUnsentProgress(puzzle).filter(
      (queued) => queued.localDate !== removed.localDate || JSON.stringify(queued.progress) !== removedProgress,
    ),
  );
}

/** Dates of a game's puzzles with progress this browser hasn't been able to send yet, pruning malformed keys. */
export function datesWithUnsentProgress(game: GameSlug): CalendarDate[] {
  const prefix = `${KEY_PREFIX}:${game}:`;
  const dates: CalendarDate[] = [];
  for (const key of storage.keys()) {
    if (!key.startsWith(prefix)) continue;
    const date = key.slice(prefix.length);
    if (isCalendarDate(date)) dates.push(date);
    else storage.remove(key);
  }
  return dates;
}

/** Forgets every puzzle's unsent progress in this browser (when signing out, once sending it has failed). */
export function dropAllUnsentProgress(): void {
  for (const key of storage.keys().filter((each) => each.startsWith(`${KEY_PREFIX}:`))) storage.remove(key);
}

function writeQueue(puzzle: PuzzleRef, queue: UnsentProgress[]): void {
  if (queue.length === 0) storage.remove(unsentProgressStorageKey(puzzle));
  else storage.set(unsentProgressStorageKey(puzzle), JSON.stringify(queue));
}

function parseQueue(stored: string): UnsentProgress[] | undefined {
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) && value.every(isUnsentProgress) ? value : undefined;
  } catch {
    return undefined;
  }
}

function isUnsentProgress(value: unknown): value is UnsentProgress {
  if (typeof value !== "object" || value === null || !("progress" in value) || !("localDate" in value)) return false;
  return value.progress !== undefined && isCalendarDate(value.localDate);
}

/**
 * `localStorage`, or memory for the rest of this page once `localStorage` fails (private browsing, blocked or full
 * storage), so progress is still sent, just not kept across reloads. Switching for good, with whatever could still be
 * read copied over, keeps reads and writes in one place: a full storage would otherwise take writes in memory while
 * reads still came from `localStorage`.
 */
const storage = (() => {
  const inMemory = new Map<string, string>();
  let localStorageWorks = true;

  function switchToMemory() {
    localStorageWorks = false;
    try {
      for (const key of Object.keys(window.localStorage).filter((each) => each.startsWith(KEY_PREFIX))) {
        const value = window.localStorage.getItem(key);
        if (value !== null) inMemory.set(key, value);
      }
    } catch {
      // Nothing can be read either: start from empty.
    }
  }

  function attempt<T>(withLocalStorage: () => T, inMemoryInstead: () => T): T {
    if (localStorageWorks) {
      try {
        return withLocalStorage();
      } catch {
        switchToMemory();
      }
    }
    return inMemoryInstead();
  }

  return {
    get: (key: string) =>
      attempt(
        () => window.localStorage.getItem(key) ?? undefined,
        () => inMemory.get(key),
      ),
    set: (key: string, value: string) =>
      attempt(
        () => window.localStorage.setItem(key, value),
        () => void inMemory.set(key, value),
      ),
    remove: (key: string) =>
      attempt(
        () => window.localStorage.removeItem(key),
        () => void inMemory.delete(key),
      ),
    keys: () =>
      attempt(
        () => Object.keys(window.localStorage),
        () => [...inMemory.keys()],
      ),
  };
})();
