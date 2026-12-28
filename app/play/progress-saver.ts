import { type PuzzleRef, writeLocalProgress } from "./local-progress";

/** How far along a snapshot is (for example the number of words found). The server only accepts snapshots that grow. */
export type ProgressSize<Progress> = (progress: Progress) => number;

export interface ProgressSaver<Progress> {
  /** Keeps progress in this browser straight away and saves it to the server. */
  save(progress: Progress): void;
  /** Sends progress the server hasn't accepted yet, for example once the browser is back online. */
  retry(): void;
}

type SaveAttempt = "saved" | "try_again_later" | "refused";

/**
 * Saves a player's progress on one puzzle: to this browser first, then to the server with the v1 API.
 * One request at a time, always the latest snapshot, and never one smaller than the server already has.
 */
export function createProgressSaver<Progress>(
  puzzle: PuzzleRef,
  sizeOf: ProgressSize<Progress>,
  serverProgressSize: number,
): ProgressSaver<Progress> {
  let sizeOnServer = serverProgressSize;
  let unsent: Progress | undefined;
  let sending = false;

  async function sendLatest() {
    if (sending || unsent === undefined) return;
    const snapshot = unsent;
    if (sizeOf(snapshot) <= sizeOnServer) {
      settle(snapshot);
      return;
    }

    sending = true;
    const attempt = await putProgress(puzzle, snapshot);
    sending = false;

    if (attempt === "try_again_later") return;
    if (attempt === "saved") sizeOnServer = sizeOf(snapshot);
    settle(snapshot);
    void sendLatest();
  }

  /** Done with this snapshot: saved, or refused by the server so there's no point retrying it. */
  function settle(snapshot: Progress) {
    if (unsent !== snapshot) return;
    unsent = undefined;
    writeLocalProgress(puzzle, { progress: snapshot, saved: true });
  }

  return {
    save(progress) {
      writeLocalProgress(puzzle, { progress, saved: false });
      unsent = progress;
      void sendLatest();
    },
    retry() {
      void sendLatest();
    },
  };
}

async function putProgress(puzzle: PuzzleRef, progress: unknown): Promise<SaveAttempt> {
  try {
    const response = await fetch(`/api/v1/games/${puzzle.game}/puzzles/${puzzle.date}/play`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress, localDate: browserToday() }),
    });
    if (response.ok) return "saved";
    if (response.status >= 500 || (await isConcurrentSaveConflict(response))) return "try_again_later";
    return "refused";
  } catch {
    return "try_again_later";
  }
}

async function isConcurrentSaveConflict(response: Response): Promise<boolean> {
  if (response.status !== 409) return false;
  const body = (await response.json().catch(() => undefined)) as { error?: string } | undefined;
  return body?.error === "conflict";
}

/** The player's local date, `YYYY-MM-DD` (en-CA formats dates that way). */
function browserToday(): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
