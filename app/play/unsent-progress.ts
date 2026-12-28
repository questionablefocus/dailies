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

function storageKey({ game, date }: PuzzleRef): string {
  return `${KEY_PREFIX}:${game}:${date}`;
}

/**
 * Progress on a puzzle kept in this browser until the server confirms it, so play survives reloads and going offline:
 * a queue with the latest progress made on each local date, oldest first. Progress made before midnight is sent with
 * its own date, so it still counts as played on the day. A queue that can't be read is removed.
 */
export function readUnsentProgress(puzzle: PuzzleRef): UnsentProgress[] {
  const stored = storage.get(storageKey(puzzle));
  if (stored === undefined) return [];
  const queue = parseQueue(stored);
  if (!queue) storage.remove(storageKey(puzzle));
  return queue ?? [];
}

/** The latest unsent progress on a puzzle, if there is any. */
export function latestUnsentProgress(puzzle: PuzzleRef): UnsentProgress | undefined {
  return readUnsentProgress(puzzle).at(-1);
}

/** Queues progress made on `localDate`, replacing any unsent progress made earlier the same day. */
export function queueUnsentProgress(puzzle: PuzzleRef, unsent: UnsentProgress): void {
  const queue = readUnsentProgress(puzzle).filter((queued) => queued.localDate !== unsent.localDate);
  writeQueue(
    puzzle,
    [...queue, unsent].toSorted((a, b) => a.localDate.localeCompare(b.localDate)),
  );
}

/** Removes progress the server has settled, unless newer progress made the same day replaced it meanwhile. */
export function settleUnsentProgress(puzzle: PuzzleRef, settled: UnsentProgress): void {
  const settledProgress = JSON.stringify(settled.progress);
  writeQueue(
    puzzle,
    readUnsentProgress(puzzle).filter(
      (queued) => queued.localDate !== settled.localDate || JSON.stringify(queued.progress) !== settledProgress,
    ),
  );
}

/** Dates of a game's puzzles with progress this browser hasn't been able to send yet. */
export function datesWithUnsentProgress(game: GameSlug): CalendarDate[] {
  const prefix = `${KEY_PREFIX}:${game}:`;
  return storage
    .keys()
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
}

function writeQueue(puzzle: PuzzleRef, queue: UnsentProgress[]): void {
  if (queue.length === 0) storage.remove(storageKey(puzzle));
  else storage.set(storageKey(puzzle), JSON.stringify(queue));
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
 * `localStorage`, or memory for this page when it's unavailable (private browsing, blocked or full storage), so
 * progress is still sent, just not kept across reloads.
 */
const storage = (() => {
  const inMemory = new Map<string, string>();
  function attempt<T>(withLocalStorage: () => T, inMemoryInstead: () => T): T {
    try {
      return withLocalStorage();
    } catch {
      return inMemoryInstead();
    }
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
