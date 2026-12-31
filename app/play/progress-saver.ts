import { games } from "../../games/catalog";
import { isTodaySomewhere } from "../../server/players/local-date";
import { todayInThisBrowser } from "../dates/today-in-this-browser";
import { retryAfterMs } from "./retry-after";
import { LONGEST_WAIT_BEFORE_SENDING_MS, QUIET_BEFORE_SENDING_MS } from "./save-timing";
import {
  datesWithUnsentProgress,
  type PuzzleRef,
  queueUnsentProgress,
  readUnsentProgress,
  settleUnsentProgress,
  type UnsentProgress,
} from "./unsent-progress";

export interface ProgressSaver {
  /**
   * Keeps progress in this browser straight away and sends it to the server once the player has stopped for
   * `QUIET_BEFORE_SENDING_MS`, so a run of quick moves is one save, or after `LONGEST_WAIT_BEFORE_SENDING_MS` while
   * moves keep coming.
   */
  save(progress: unknown): void;
  /**
   * Sends progress waiting for the player to stop straight away (or once the server's wait is over), as when the
   * page is hidden or closed. It reaches `fetch` synchronously, since a `pagehide` handler may get no further. With a
   * save already on its way, the newest progress goes as soon as that one is back (whatever its answer), if the page
   * is still there.
   */
  sendNow(): void;
  /** Starts sending, or carries on after a pause: progress left unsent in this browser first. */
  resume(): void;
  /**
   * Sends progress still waiting (once a save on its way is back, if one is), then stops sending (and retrying) until
   * resumed. Progress stays in this browser.
   */
  pause(): void;
  /**
   * Resolves once the progress kept in this browser has been sent: at once when there's none, or when the server's
   * wait after a 429 runs past `giveUpAfterMs`; otherwise when the queue is empty or a save didn't go through. It
   * sends now (bringing forward a retry waiting after a failed save), or after a save already on its way, or once the
   * server's wait after a 429 is over.
   */
  flush(giveUpAfterMs: number): Promise<void>;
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
  /** Not saved this time (offline, a server error): send again later, or sooner once there's new progress. */
  | { result: "try_again_later" }
  /** Too many saves: send nothing for `waitMs` (or the backoff, if longer), even as new progress is made. */
  | { result: "slow_down"; waitMs: number }
  /** The server will never take this progress: forget it. */
  | { result: "refused" }
  /** The server can't take it now (the puzzle isn't out, say): keep it in this browser for the next visit. */
  | { result: "kept" }
  /** Another save of this play landed first (another tab or device): send again at once, since the server re-reads. */
  | { result: "conflict" };

const FIRST_RETRY_DELAY_MS = 2_000;
const LONGEST_RETRY_DELAY_MS = 60_000;
/**
 * Browsers allow keepalive requests (which outlive the page, so the last save survives closing the tab) only while
 * their bodies in flight add up to 64 KiB across the whole page. A Sudoku or Sum Strike play at its 1,000-move cap is
 * under 40 KB, so concurrent flushes track their shared in-flight total and fall back to non-keepalive past the cap.
 */
const KEEPALIVE_BODY_LIMIT_BYTES = 64 * 1024;
let inFlightKeepaliveBytes = 0;

/**
 * Saves a player's progress on one puzzle with the v1 API, from the queue of unsent progress in this browser: one
 * request at a time, in the order it was made, each removed once the server has settled it. Progress waits in the
 * queue until the player stops making moves for a few seconds, and only the latest is sent. Failed saves are retried
 * with backoff.
 */
export function createProgressSaver(puzzle: PuzzleRef, { onServerProgress }: ProgressSaverOptions = {}): ProgressSaver {
  let sending = false;
  let paused = true;
  /** True if `save()` queued newer progress while a request was in flight. */
  let queuedWhileSending = false;
  /** The next send: once the player stops, a retry, or the end of the server's wait. */
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  /** The earliest send asked for while a save was on its way, as a `Date.now()` time, made once that save is back. */
  let sendAskedForAt: number | undefined;
  /** When the first move not yet on its way was made, as a `Date.now()` time. */
  let firstWaitingMoveAt: number | undefined;
  let retryDelay = FIRST_RETRY_DELAY_MS;
  /** Until when the server asked for nothing to be sent (a 429), as a `Date.now()` time. */
  let waitingUntil = 0;
  /** Whether the last save was answered with a conflict, so a second one in a row waits like any failure. */
  let justConflicted = false;
  /** Resolves each `flush` waiting for the queue to be sent. */
  let flushesWaiting: (() => void)[] = [];

  function finishFlushes() {
    for (const flushed of flushesWaiting) flushed();
    flushesWaiting = [];
  }

  /**
   * The one place a send is asked for: in `delayMs`, or once the server's wait is over if that's later. A send asked
   * for replaces the one waiting, so a newer move starts the wait again. While a save is on its way nothing is
   * scheduled: the earliest send asked for is kept, and `sendNext` makes it once that save is back. A send due now
   * reaches `fetch` synchronously.
   */
  function sendIn(delayMs: number) {
    const now = Date.now();
    const at = Math.max(now + delayMs, waitingUntil);
    if (sending) {
      sendAskedForAt = Math.min(sendAskedForAt ?? at, at);
      return;
    }
    clearTimeout(sendTimer);
    sendTimer = undefined;
    if (at <= now) {
      void sendNext();
      return;
    }
    sendTimer = setTimeout(() => {
      sendTimer = undefined;
      void sendNext();
    }, at - now);
  }

  async function sendNext({ evenIfPaused = false } = {}) {
    const [next] = readUnsentProgress(puzzle);
    if (next === undefined) finishFlushes();
    if ((paused && !evenIfPaused) || sending || next === undefined) return;
    firstWaitingMoveAt = undefined;

    sending = true;
    queuedWhileSending = false;
    const attempt = await putProgress(puzzle, next);
    sending = false;
    const askedForAt = sendAskedForAt;
    sendAskedForAt = undefined;
    const newerProgressQueued = queuedWhileSending;
    queuedWhileSending = false;
    const retryIn = retryDelay;
    // The first conflict in a row is sent again at once: the server reads the play afresh, so it usually goes through.
    const retryAtOnce = attempt.result === "conflict" && !justConflicted;
    justConflicted = attempt.result === "conflict";
    if (retryAtOnce) {
      void sendNext({ evenIfPaused: true });
      return;
    }
    settle(attempt, next);
    if (readUnsentProgress(puzzle).length === 0 || !settlesTheProgress(attempt)) finishFlushes();

    if (paused) {
      // The page stopped saving while this save was on its way: only send a follow-up when the save settled
      // (saved/refused) or newer progress was queued meanwhile, never an immediate retry of a failed save.
      const shouldFollowUp = attempt.result === "saved" || attempt.result === "refused" || newerProgressQueued;
      if (askedForAt !== undefined && shouldFollowUp && waitingUntil <= Date.now()) {
        void sendNext({ evenIfPaused: true });
      }
      return;
    }
    const askedForIn = askedForAt === undefined ? undefined : askedForAt - Date.now();
    if (attempt.result === "try_again_later" || attempt.result === "conflict") {
      sendIn(newerProgressQueued ? Math.min(retryIn, askedForIn ?? retryIn) : retryIn);
    }
    // Kept progress stays queued for the next visit, and anything queued behind it, unless a send is asked for.
    else if (attempt.result === "kept") {
      if (askedForIn !== undefined) sendIn(askedForIn);
    }
    // After a 429, `sendIn` holds this until the server's wait is over; otherwise it sends the rest of the queue.
    else sendIn(askedForIn ?? 0);
  }

  /** What a save's answer means for the queue and the next retry. */
  function settle(attempt: SaveAttempt, sent: UnsentProgress) {
    if (attempt.result === "slow_down") {
      waitingUntil = Date.now() + Math.max(retryDelay, attempt.waitMs);
      backOff();
      return;
    }
    if (attempt.result === "try_again_later" || attempt.result === "conflict") {
      backOff();
      return;
    }
    retryDelay = FIRST_RETRY_DELAY_MS;
    if (!settlesTheProgress(attempt)) return;
    settleUnsentProgress(puzzle, sent);
    const nothingNewer = readUnsentProgress(puzzle).length === 0;
    if (attempt.result === "saved" && nothingNewer) onServerProgress?.(attempt.serverProgress);
  }

  function backOff() {
    retryDelay = Math.min(retryDelay * 2, LONGEST_RETRY_DELAY_MS);
  }

  return {
    save(progress) {
      queueUnsentProgress(puzzle, { progress, localDate: todayInThisBrowser() });
      if (sending) queuedWhileSending = true;
      const now = Date.now();
      firstWaitingMoveAt ??= now;
      // A newer move starts the wait again, in place of a retry, up to the longest wait.
      sendIn(Math.min(QUIET_BEFORE_SENDING_MS, firstWaitingMoveAt + LONGEST_WAIT_BEFORE_SENDING_MS - now));
    },
    sendNow() {
      sendIn(0);
    },
    resume() {
      paused = false;
      sendIn(0);
    },
    pause() {
      sendIn(0);
      paused = true;
      clearTimeout(sendTimer);
      sendTimer = undefined;
    },
    flush(giveUpAfterMs) {
      if (!sending && readUnsentProgress(puzzle).length === 0) return Promise.resolve();
      // Nothing can be sent before the server's wait is over, so there's no point holding the next page for it.
      if (waitingUntil > Date.now() + giveUpAfterMs) return Promise.resolve();
      const flushed = new Promise<void>((resolve) => flushesWaiting.push(resolve));
      sendIn(0);
      return flushed;
    },
  };
}

/**
 * Sends every puzzle's unsent progress in this browser at once, oldest first for each puzzle, as a last try before
 * signing out. Returns true when nothing is left unsent, and gives up after `giveUpAfterMs`.
 */
export async function sendAllUnsentProgress({ giveUpAfterMs }: { giveUpAfterMs: number }): Promise<boolean> {
  const puzzles = games.flatMap(({ slug }) => datesWithUnsentProgress(slug).map((date) => ({ game: slug, date })));
  const timedOut = new Promise<void>((resolve) => setTimeout(resolve, giveUpAfterMs));
  await Promise.race([Promise.all(puzzles.map(sendPuzzlesQueueInOrder)), timedOut]);
  return puzzles.every((puzzle) => readUnsentProgress(puzzle).length === 0);
}

/** Sends a puzzle's unsent progress in order, stopping at the first the server doesn't settle. */
async function sendPuzzlesQueueInOrder(puzzle: PuzzleRef): Promise<void> {
  for (const unsent of readUnsentProgress(puzzle)) {
    // oxlint-disable-next-line no-await-in-loop -- progress is sent in the order it was made
    const attempt = await putProgress(puzzle, unsent);
    if (!settlesTheProgress(attempt)) return;
    settleUnsentProgress(puzzle, unsent);
  }
}

/** Whether the server has settled the progress sent, saved or refused for good, so it leaves this browser's queue. */
function settlesTheProgress({ result }: SaveAttempt): boolean {
  return result === "saved" || result === "refused";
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
  const requestBody = JSON.stringify({ progress, localDate: sentLocalDate });
  const bodyBytes = new TextEncoder().encode(requestBody).byteLength;
  const keepalive = bodyBytes > 0 && inFlightKeepaliveBytes + bodyBytes <= KEEPALIVE_BODY_LIMIT_BYTES;
  if (keepalive) inFlightKeepaliveBytes += bodyBytes;
  try {
    const response = await fetch(playUrl(puzzle), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: requestBody,
      keepalive,
    });
    const body = (await response.json().catch(() => ({}))) as SaveResponseBody;
    return attemptFrom(response, body);
  } catch {
    return { result: "try_again_later" };
  } finally {
    if (keepalive) inFlightKeepaliveBytes = Math.max(0, inFlightKeepaliveBytes - bodyBytes);
  }
}

interface SaveResponseBody {
  error?: string;
  play?: { progress: unknown };
}

/** What a save's response means for the progress sent. */
function attemptFrom({ status, headers }: Pick<Response, "status" | "headers">, body: SaveResponseBody): SaveAttempt {
  const { error, play } = body;
  if (status === 429) {
    return { result: "slow_down", waitMs: Math.min(retryAfterMs(headers) ?? 0, LONGEST_RETRY_DELAY_MS) };
  }
  // Refused as rewinding the saved play: carry on from the saved play instead.
  if (play && (status < 300 || error === "progress_rewound")) return { result: "saved", serverProgress: play.progress };
  if (status === 409 && error === "conflict") return { result: "conflict" };
  if (status >= 500) return { result: "try_again_later" };
  if (status === 422 || status === 403 || (status === 400 && error === "invalid_date")) return { result: "refused" };
  return { result: "kept" };
}

/** The savers of the puzzles open on this page: one while a game page is open. */
const openPuzzleSavers = new Set<ProgressSaver>();

/** Marks `saver` as the open puzzle's, which pages about to read the player's progress wait for. Returns the undo. */
export function whileOpen(saver: ProgressSaver): () => void {
  openPuzzleSavers.add(saver);
  return () => openPuzzleSavers.delete(saver);
}

/**
 * Has the open puzzle's saver send what it's keeping, for a page about to read the player's progress, giving up after
 * `giveUpAfterMs`. Other puzzles' progress is left to their own pages.
 */
export async function sendOpenPuzzlesProgress({ giveUpAfterMs }: { giveUpAfterMs: number }): Promise<void> {
  const givenUp = new Promise<void>((resolve) => setTimeout(resolve, giveUpAfterMs));
  await Promise.race([Promise.all([...openPuzzleSavers].map((saver) => saver.flush(giveUpAfterMs))), givenUp]);
}
