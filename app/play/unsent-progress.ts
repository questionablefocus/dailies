import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../../server/shared/calendar-date";

export interface PuzzleRef {
  game: GameSlug;
  date: CalendarDate;
}

const KEY_PREFIX = "dailies:unsent-progress";

function storageKey({ game, date }: PuzzleRef): string {
  return `${KEY_PREFIX}:${game}:${date}`;
}

/**
 * Progress kept in this browser until the server confirms it, so play survives reloads and going offline.
 * Storage can be unavailable (private browsing, blocked storage); play then carries on without it.
 */
export function readUnsentProgress(puzzle: PuzzleRef): unknown {
  try {
    const stored = window.localStorage.getItem(storageKey(puzzle));
    return stored === null ? undefined : JSON.parse(stored);
  } catch {
    return undefined;
  }
}

export function writeUnsentProgress(puzzle: PuzzleRef, progress: unknown): void {
  try {
    window.localStorage.setItem(storageKey(puzzle), JSON.stringify(progress));
  } catch {
    // Storage is full or unavailable: progress is still sent to the server.
  }
}

/** Forgets unsent progress once the server has it, unless newer progress (say, from another tab) replaced it. */
export function forgetUnsentProgress(puzzle: PuzzleRef, sent: unknown): void {
  try {
    const key = storageKey(puzzle);
    if (window.localStorage.getItem(key) === JSON.stringify(sent)) window.localStorage.removeItem(key);
  } catch {
    // Nothing to forget.
  }
}

/** Dates of a game's puzzles with progress this browser hasn't been able to send yet. */
export function datesWithUnsentProgress(game: GameSlug): CalendarDate[] {
  try {
    const prefix = `${KEY_PREFIX}:${game}:`;
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length));
  } catch {
    return [];
  }
}
