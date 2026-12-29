import { type ReactNode, useEffect, useRef } from "react";
import { useRevalidator } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { ProgressRules } from "../../games/progress-rules";
import type { DailyPuzzlePage } from "./daily-puzzle.server";
import { HowToPlay } from "./HowToPlay";
import { SavedProgress } from "./SavedProgress";
import { todayInThisBrowser } from "./today-in-this-browser";

interface DailyPuzzleProps<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  page: DailyPuzzlePage<Puzzle, Progress>;
  /** Renders the game with the player's `progress`, calling `onProgress` whenever they make a move. */
  children: (progress: Progress, onProgress: (progress: Progress) => void) => ReactNode;
}

const PUZZLE_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A daily puzzle page: its heading ("Wordsmith #3 · 30 Dec") and the game, with the player's progress saved. */
export function DailyPuzzle<Puzzle, Progress>({ rules, page, children }: DailyPuzzleProps<Puzzle, Progress>) {
  useTodayInThisBrowser(page);
  const { name } = gameBySlug[rules.game];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">
          {`${name} `}
          <span className="font-normal text-stone-500">{`#${page.number} · ${formatPuzzleDate(page.date)}`}</span>
        </h1>
        <HowToPlay game={rules.game} />
      </div>
      <SavedProgress rules={rules} date={page.date} puzzle={page.puzzle} serverProgress={page.progress}>
        {children}
      </SavedProgress>
    </>
  );
}

/** The `<title>` of a daily puzzle page, for example "Wordsmith #3 | Dailies". */
export function dailyPuzzleTitle(game: GameSlug, page: { number: number } | undefined): string {
  const { name } = gameBySlug[game];
  return `${page ? `${name} #${page.number}` : name} | Dailies`;
}

function formatPuzzleDate(date: string): string {
  return PUZZLE_DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

/**
 * Today's page follows the player's local date, so reload its data whenever the date in this browser isn't the page's:
 * once hydrated (on a first visit the server doesn't know the player's time zone yet, so it showed today in UTC), and
 * whenever the player comes back to the tab or the browser comes back online (it may have been left open overnight).
 * Reloads at most once for each date, so events firing together, or a server that still disagrees, don't repeat it.
 */
function useTodayInThisBrowser({ isTodayPage, date }: { isTodayPage: boolean; date: string }) {
  const { revalidate } = useRevalidator();
  const reloadedFor = useRef<string>(undefined);

  useEffect(() => {
    if (!isTodayPage) return undefined;
    const reloadIfTheDateChanged = () => {
      const today = todayInThisBrowser();
      if (today === date || today === reloadedFor.current || !navigator.onLine) return;
      reloadedFor.current = today;
      void revalidate();
    };
    const reloadIfVisibleAgain = () => {
      if (document.visibilityState === "visible") reloadIfTheDateChanged();
    };
    reloadIfTheDateChanged();
    document.addEventListener("visibilitychange", reloadIfVisibleAgain);
    window.addEventListener("focus", reloadIfTheDateChanged);
    window.addEventListener("online", reloadIfTheDateChanged);
    return () => {
      document.removeEventListener("visibilitychange", reloadIfVisibleAgain);
      window.removeEventListener("focus", reloadIfTheDateChanged);
      window.removeEventListener("online", reloadIfTheDateChanged);
    };
  }, [isTodayPage, date, revalidate]);
}
