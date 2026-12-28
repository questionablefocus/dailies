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
 * Progress kept in this browser until the server confirms it, so play survives reloads and going offline. An entry
 * that can't be read is removed. Storage can be unavailable (private browsing, blocked storage); play then carries on
 * without it.
 */
export function readUnsentProgress(puzzle: PuzzleRef): UnsentProgress | undefined {
  try {
    const stored = window.localStorage.getItem(storageKey(puzzle));
    if (stored === null) return undefined;
    const unsent = parseUnsentProgress(stored);
    if (!unsent) window.localStorage.removeItem(storageKey(puzzle));
    return unsent;
  } catch {
    return undefined;
  }
}

export function writeUnsentProgress(puzzle: PuzzleRef, unsent: UnsentProgress): void {
  try {
    window.localStorage.setItem(storageKey(puzzle), JSON.stringify(unsent));
  } catch {
    // Storage is full or unavailable: progress is still sent to the server.
  }
}

/** Forgets unsent progress once it's settled, unless newer progress (say, from another tab) replaced it. */
export function forgetUnsentProgress(puzzle: PuzzleRef, settled: UnsentProgress): void {
  try {
    const stored = readUnsentProgress(puzzle);
    if (stored && JSON.stringify(stored.progress) === JSON.stringify(settled.progress)) {
      window.localStorage.removeItem(storageKey(puzzle));
    }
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

function parseUnsentProgress(stored: string): UnsentProgress | undefined {
  try {
    const value: unknown = JSON.parse(stored);
    if (typeof value !== "object" || value === null || !("progress" in value) || !("localDate" in value)) return;
    const { progress, localDate } = value;
    return progress !== undefined && isCalendarDate(localDate) ? { progress, localDate } : undefined;
  } catch {
    return undefined;
  }
}
