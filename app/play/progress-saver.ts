import { isTodaySomewhere } from "../../server/players/local-date";
import { todayInThisBrowser } from "../dates/today-in-this-browser";
import {
  type PuzzleRef,
  queueUnsentProgress,
  readUnsentProgress,
  settleUnsentProgress,
  type UnsentProgress,
} from "./unsent-progress";

export interface ProgressSaver {
  /** Keeps progress in this browser straight away and sends it to the server. */
  save(progress: unknown): void;
  /** Starts sending, or carries on after a pause: progress left unsent in this browser first. */
  resume(): void;
  /** Stops sending (and retrying) until resumed. Progress stays in this browser. */
  pause(): void;
}

interface ProgressSaverOptions {
  /**
   * Called with the server's progress after a save, unless the player has made progress since: usually what was
   * sent, but it can include progress from another tab or device, or be the saved play when the server refused to
   * rewind it.
   */
  onServerProgress?: (progress: unknown) => void;
}

type SaveAttempt =
  | { result: "saved"; serverProgress: unknown }
  | { result: "try_again_later" }
  /** The server will never take this progress: forget it. */
  | { result: "refused" }
  /** The server can't take it now (the puzzle isn't out, say): keep it in this browser for the next visit. */
  | { result: "kept" };

const FIRST_RETRY_DELAY_MS = 2_000;
const LONGEST_RETRY_DELAY_MS = 60_000;

/**
 * Saves a player's progress on one puzzle with the v1 API, from the queue of unsent progress in this browser: one
 * request at a time, in the order it was made, each removed once the server has settled it. Failed saves are retried with backoff.
 */
export function createProgressSaver(puzzle: PuzzleRef, { onServerProgress }: ProgressSaverOptions = {}): ProgressSaver {
  let sending = false;
  let paused = true;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = FIRST_RETRY_DELAY_MS;

  async function sendNext() {
    const [next] = readUnsentProgress(puzzle);
    if (paused || sending || next === undefined) return;
    clearTimeout(retryTimer);

    sending = true;
    const attempt = await putProgress(puzzle, next);
    sending = false;

    if (attempt.result === "try_again_later") {
      retryLater();
      return;
    }
    retryDelay = FIRST_RETRY_DELAY_MS;
    // Kept progress stays queued for the next visit; anything queued behind it waits too.
    if (attempt.result === "kept") return;
    settleUnsentProgress(puzzle, next);
    const nothingNewer = readUnsentProgress(puzzle).length === 0;
    if (attempt.result === "saved" && nothingNewer) onServerProgress?.(attempt.serverProgress);
    void sendNext();
  }

  function retryLater() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void sendNext(), retryDelay);
    retryDelay = Math.min(retryDelay * 2, LONGEST_RETRY_DELAY_MS);
  }

  return {
    save(progress) {
      queueUnsentProgress(puzzle, { progress, localDate: todayInThisBrowser() });
      void sendNext();
    },
    resume() {
      paused = false;
      void sendNext();
    },
    pause() {
      paused = true;
      clearTimeout(retryTimer);
    },
  };
}

function playUrl({ game, date }: PuzzleRef): string {
  return `/api/v1/games/${game}/puzzles/${date}/play`;
}

/**
 * Sends progress with the local date it was made on, so a save retried after midnight still counts on the day.
 * Once that date isn't today anywhere on Earth the server would refuse it, so today's date is sent instead.
 */
async function putProgress(puzzle: PuzzleRef, { progress, localDate }: UnsentProgress): Promise<SaveAttempt> {
  const sentLocalDate = isTodaySomewhere(localDate, new Date()) ? localDate : todayInThisBrowser();
  try {
    const response = await fetch(playUrl(puzzle), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress, localDate: sentLocalDate }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string; play?: { progress: unknown } };
    return attemptFrom(response.status, body);
  } catch {
    return { result: "try_again_later" };
  }
}

function attemptFrom(status: number, { error, play }: { error?: string; play?: { progress: unknown } }): SaveAttempt {
  // Refused as rewinding the saved play: carry on from the saved play instead.
  if (play && (status < 300 || error === "progress_rewound")) return { result: "saved", serverProgress: play.progress };
  if (status >= 500 || (status === 409 && error === "conflict")) return { result: "try_again_later" };
  if (status === 422 || status === 403) return { result: "refused" };
  return { result: "kept" };
}
