import { type ReactNode, useEffect, useRef } from "react";
import { useRevalidator } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { ProgressRules } from "../../games/progress-rules";
import type { DailyPuzzlePage } from "./daily-puzzle.server";
import { SavedProgress } from "./SavedProgress";
import { todayInThisBrowser } from "./today-in-this-browser";

interface DailyPuzzleProps<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  page: DailyPuzzlePage<Puzzle, Progress>;
  /** Renders the game with the player's `progress`, calling `onProgress` whenever they make a move. */
  children: (progress: Progress | undefined, onProgress: (progress: Progress) => void) => ReactNode;
}

const PUZZLE_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A daily puzzle page: its heading ("Wordsmith #3 · 30 Dec") and the game, with the player's progress saved. */
export function DailyPuzzle<Puzzle, Progress>({ rules, page, children }: DailyPuzzleProps<Puzzle, Progress>) {
  useTodayInThisBrowser(page);
  const { name } = gameBySlug[rules.game];

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">
        {`${name} `}
        <span className="font-normal text-stone-500">{`#${page.number} · ${formatPuzzleDate(page.date)}`}</span>
      </h1>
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
 * On a first visit the server doesn't know the player's time zone yet, so today's page shows the puzzle for today
 * in UTC. Once hydrated (the time zone cookie is set by then), load the puzzle for today in this browser instead.
 */
function useTodayInThisBrowser({ isTodayPage, date }: { isTodayPage: boolean; date: string }) {
  const { revalidate } = useRevalidator();
  const alreadyReloaded = useRef(false);

  useEffect(() => {
    if (!isTodayPage || alreadyReloaded.current || todayInThisBrowser() === date) return;
    alreadyReloaded.current = true;
    void revalidate();
  }, [isTodayPage, date, revalidate]);
}
