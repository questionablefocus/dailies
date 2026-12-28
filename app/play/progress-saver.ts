import { calendarDateIn } from "../../server/shared/calendar-date";
import { isAheadOf, type ProgressRulesFor, progressToResume } from "./progress-rules";
import { forgetUnsentProgress, type PuzzleRef, writeUnsentProgress } from "./unsent-progress";

export interface ProgressSaver {
  /** Keeps progress in this browser straight away and sends it to the server. */
  save(progress: unknown): void;
  /** Sends unsent progress now, for example once the browser is back online. */
  retry(): void;
  stop(): void;
}

interface ProgressSaverOptions<Progress> {
  puzzle: PuzzleRef;
  progressRules: ProgressRulesFor<Progress>;
  /** Called when the server had progress this browser didn't (say, from another tab), with the two reconciled. */
  onReconciled?: (progress: Progress) => void;
}

type SaveAttempt = "saved" | "rewound" | "try_again_later" | "refused";

type ServerPlay = { definition: unknown; progress: unknown } | "try_again_later" | "refused";

const FIRST_RETRY_DELAY_MS = 2_000;
const LONGEST_RETRY_DELAY_MS = 60_000;

/**
 * Saves a player's progress on one puzzle with the v1 API: one request at a time, always the latest progress.
 * Failed saves are retried with backoff. If the server has moved on without this browser (another tab or device),
 * its progress and this browser's are reconciled with the game's rules and the result is saved instead.
 */
export function createProgressSaver<Progress>({
  puzzle,
  progressRules,
  onReconciled,
}: ProgressSaverOptions<Progress>): ProgressSaver {
  let unsent: unknown;
  let sending = false;
  let stopped = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = FIRST_RETRY_DELAY_MS;

  async function sendLatest() {
    if (stopped || sending || unsent === undefined) return;
    clearTimeout(retryTimer);
    const snapshot = unsent;

    sending = true;
    const attempt = await putProgress(puzzle, snapshot);
    const outcome = attempt === "rewound" ? await reconcileWithServer() : attempt;
    sending = false;

    if (outcome === "try_again_later") {
      retryLater();
      return;
    }
    retryDelay = FIRST_RETRY_DELAY_MS;
    if (outcome === "saved" || outcome === "refused") settle(snapshot);
    void sendLatest();
  }

  /** The server's progress doesn't lead to ours: combine the two, and send that if it adds anything. */
  async function reconcileWithServer(): Promise<"reconciled" | "try_again_later" | "refused"> {
    const play = await fetchServerPlay(puzzle);
    if (play === "try_again_later" || play === "refused") return play;
    const rules = progressRules(play.definition);
    const latest = rules?.parse(unsent);
    if (!rules || latest === undefined) return "refused";

    const server = rules.parse(play.progress);
    const reconciled = progressToResume(rules, server, latest);
    onReconciled?.(reconciled);
    if (isAheadOf(rules, server, reconciled)) {
      unsent = reconciled;
      writeUnsentProgress(puzzle, reconciled);
    } else {
      settle(unsent);
    }
    return "reconciled";
  }

  /** Done with this progress: the server has it, or refused it so there's no point sending it again. */
  function settle(progress: unknown) {
    if (unsent !== progress) return;
    unsent = undefined;
    forgetUnsentProgress(puzzle, progress);
  }

  function retryLater() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void sendLatest(), retryDelay);
    retryDelay = Math.min(retryDelay * 2, LONGEST_RETRY_DELAY_MS);
  }

  return {
    save(progress) {
      writeUnsentProgress(puzzle, progress);
      unsent = progress;
      void sendLatest();
    },
    retry() {
      void sendLatest();
    },
    stop() {
      stopped = true;
      clearTimeout(retryTimer);
    },
  };
}

function playUrl({ game, date }: PuzzleRef): string {
  return `/api/v1/games/${game}/puzzles/${date}`;
}

async function putProgress(puzzle: PuzzleRef, progress: unknown): Promise<SaveAttempt> {
  try {
    const response = await fetch(`${playUrl(puzzle)}/play`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress, localDate: calendarDateIn(undefined, new Date()) }),
    });
    const { error } = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.ok) return "saved";
    if (response.status >= 500) return "try_again_later";
    if (response.status !== 409) return "refused";
    return error === "progress_rewound" ? "rewound" : "try_again_later";
  } catch {
    return "try_again_later";
  }
}

async function fetchServerPlay(puzzle: PuzzleRef): Promise<ServerPlay> {
  try {
    const response = await fetch(playUrl(puzzle));
    const body = (await response.json()) as { puzzle: { definition: unknown }; play: { progress: unknown } | null };
    if (response.status >= 500) return "try_again_later";
    if (!response.ok) return "refused";
    return { definition: body.puzzle.definition, progress: body.play?.progress };
  } catch {
    return "try_again_later";
  }
}
