import { gameBySlug, type GameSlug } from "../../games/catalog";
import { gameRules } from "../../games/rules";
import { formatShortPuzzleDate } from "../components/puzzle-date";
import { gameComponent } from "../games/game-components";
import { GameIcon } from "../games/icons";
import { useTodayInThisBrowser } from "../hooks/useTodayInThisBrowser";
import type { DailyPuzzlePage } from "./daily-puzzle.server";
import { HowEveryoneDid } from "./HowEveryoneDid";
import { HowToPlay } from "./HowToPlay";
import { SavedProgress } from "./SavedProgress";

/**
 * A daily puzzle page: its heading ("Wordsmith · 30 Dec"), the game (from `game-components.ts`) with the player's progress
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
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <GameIcon game={page.game} className="size-7 shrink-0" />
          <span>
            {`${name} `}
            <span className="font-normal text-stone-500">{`· ${formatShortPuzzleDate(page.date)}`}</span>
          </span>
        </h1>
        <HowToPlay game={page.game} />
      </div>
      <SavedProgress rules={rules} date={page.date} puzzle={page.puzzle} serverProgress={page.progress}>
        {({ progress, onProgress, confirmedProgress }) => (
          <>
            <Game
              puzzle={page.puzzle}
              puzzleNumber={page.number}
              puzzleUrl={page.puzzleUrl}
              progress={progress}
              onProgress={onProgress}
            />
            <HowEveryoneDid rules={rules} puzzle={page.puzzle} date={page.date} confirmedProgress={confirmedProgress} />
          </>
        )}
      </SavedProgress>
    </>
  );
}
