import type { GameSlug } from "../../games/catalog";

export interface PuzzleRef {
  game: GameSlug;
  /** The puzzle's date, `YYYY-MM-DD`. */
  date: string;
}

/** The latest progress on a puzzle as kept in this browser. */
export interface LocalProgress {
  progress: unknown;
  /** False until the server has accepted this progress. */
  saved: boolean;
}

function storageKey({ game, date }: PuzzleRef): string {
  return `dailies:progress:${game}:${date}`;
}

/** Storage can be unavailable (private browsing, blocked cookies); play carries on without it. */
export function readLocalProgress(puzzle: PuzzleRef): LocalProgress | undefined {
  try {
    const stored = window.localStorage.getItem(storageKey(puzzle));
    const parsed: unknown = stored === null ? undefined : JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null || !("progress" in parsed)) return undefined;
    return { progress: parsed.progress, saved: "saved" in parsed && parsed.saved === true };
  } catch {
    return undefined;
  }
}

export function writeLocalProgress(puzzle: PuzzleRef, localProgress: LocalProgress): void {
  try {
    window.localStorage.setItem(storageKey(puzzle), JSON.stringify(localProgress));
  } catch {
    // Storage is full or unavailable: progress is still saved to the server.
  }
}
