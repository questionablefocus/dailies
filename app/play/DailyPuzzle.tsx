import { type ReactNode, useEffect, useRef } from "react";
import { useRevalidator } from "react-router";

import { findGame, type GameSlug } from "../../games/catalog";
import { calendarDateIn } from "../../server/shared/calendar-date";
import type { DailyPuzzleData } from "./daily-puzzle.server";
import type { ProgressRulesFor } from "./progress-rules";
import { SavedProgress } from "./SavedProgress";

interface DailyPuzzleProps<Puzzle, Progress> {
  game: GameSlug;
  page: DailyPuzzleData<Puzzle>;
  progressRules: ProgressRulesFor<Progress>;
  children: (initialProgress: Progress | undefined, onProgressChange: (progress: Progress) => void) => ReactNode;
}

const PUZZLE_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A daily puzzle page: its heading ("Wordsmith #3 · 30 Dec") and the game, with the player's progress saved. */
export function DailyPuzzle<Puzzle, Progress>({
  game,
  page,
  progressRules,
  children,
}: DailyPuzzleProps<Puzzle, Progress>) {
  useTodayInThisBrowser(page);
  const { name } = findGame(game)!;

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">
        {`${name} `}
        <span className="font-normal text-stone-500">{`#${page.number} · ${formatPuzzleDate(page.date)}`}</span>
      </h1>
      <SavedProgress
        puzzle={{ game, date: page.date }}
        definition={page.puzzle}
        serverProgress={page.savedProgress}
        progressRules={progressRules}
      >
        {children}
      </SavedProgress>
    </>
  );
}

/** The `<title>` of a daily puzzle page, for example "Wordsmith #3 | Dailies". */
export function dailyPuzzleTitle(game: GameSlug, page: DailyPuzzleData<unknown> | undefined): string {
  const { name } = findGame(game)!;
  return `${page ? `${name} #${page.number}` : name} | Dailies`;
}

function formatPuzzleDate(date: string): string {
  return PUZZLE_DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

/**
 * On a first visit the server doesn't know the player's time zone yet, so today's page shows the puzzle for today
 * in UTC. Once hydrated (the time zone cookie is set by then), load the puzzle for today in this browser instead.
 */
function useTodayInThisBrowser({ isTodayPage, date }: DailyPuzzleData<unknown>) {
  const { revalidate } = useRevalidator();
  const alreadyReloaded = useRef(false);

  useEffect(() => {
    if (!isTodayPage || alreadyReloaded.current || calendarDateIn(undefined, new Date()) === date) return;
    alreadyReloaded.current = true;
    void revalidate();
  }, [isTodayPage, date, revalidate]);
}
