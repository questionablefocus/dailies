import { gameBySlug, type GameSlug } from "../../games/catalog";
import { gameRules } from "../../games/rules";
import { gameComponent } from "../games/game-components";
import { useTodayInThisBrowser } from "../hooks/useTodayInThisBrowser";
import type { DailyPuzzlePage } from "./daily-puzzle.server";
import { HowEveryoneDid } from "./HowEveryoneDid";
import { HowToPlay } from "./HowToPlay";
import { SavedProgress } from "./SavedProgress";

const PUZZLE_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * A daily puzzle page: its heading ("Wordsmith #3 · 30 Dec"), the game (from `game-components.ts`) with the player's progress
 * saved, and how everyone did once the player's play counts.
 */
export function DailyPuzzle<G extends GameSlug>({ page }: { page: DailyPuzzlePage<G> }) {
  useTodayInThisBrowser({ followsToday: page.isTodayPage, date: page.date });
  const { name } = gameBySlug[page.game];
  const rules = gameRules[page.game];
  const Game = gameComponent(page.game);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">
          {`${name} `}
          <span className="font-normal text-stone-500">{`#${page.number} · ${formatPuzzleDate(page.date)}`}</span>
        </h1>
        <HowToPlay game={page.game} />
      </div>
      <SavedProgress rules={rules} date={page.date} puzzle={page.puzzle} serverProgress={page.progress}>
        {({ progress, onProgress, confirmedProgress }) => (
          <>
            <Game puzzle={page.puzzle} puzzleNumber={page.number} progress={progress} onProgress={onProgress} />
            <HowEveryoneDid rules={rules} puzzle={page.puzzle} date={page.date} confirmedProgress={confirmedProgress} />
          </>
        )}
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
