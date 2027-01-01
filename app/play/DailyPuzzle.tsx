import { Link } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import { monthOf } from "../../server/shared/calendar-month";
import { archiveMonthPath } from "../archive/archive-paths";
import { useAccount } from "../auth/use-account";
import { formatShortPuzzleDate } from "../components/puzzle-date";
import type { GameBundle } from "../games/game-ui";
import { GameIcon } from "../games/icons";
import { useTodayInThisBrowser } from "../hooks/useTodayInThisBrowser";
import type { DailyPuzzlePage } from "./daily-puzzle.server";
import { FriendsResults } from "./FriendsResults";
import { HowEveryoneDid } from "./HowEveryoneDid";
import { HowToPlay } from "./HowToPlay";
import { OnceYourPlayCounts } from "./OnceYourPlayCounts";
import { SavedProgress } from "./SavedProgress";

/**
 * A daily puzzle page: its heading ("Wordsmith · 30 Dec"), the game (from its lazy bundle in `game-components.ts`) with
 * the player's progress saved, how everyone did and how their friends did once the player's play counts, and a link to
 * the game's archive for the puzzle's month.
 */
export function DailyPuzzle<G extends GameSlug>({ page, bundle }: { page: DailyPuzzlePage<G>; bundle: GameBundle<G> }) {
  useTodayInThisBrowser({ followsToday: page.isTodayPage, date: page.date });
  const { name } = gameBySlug[page.game];
  const { Game, rules, Rules, PuzzleStatsDetail, summarizeOutcome } = bundle;
  const signedIn = useAccount()?.signIn === "signed-in";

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
        <HowToPlay game={page.game} Rules={Rules} />
      </div>
      <SavedProgress rules={rules} date={page.date} puzzle={page.puzzle} serverProgress={page.progress}>
        {({ progress, onProgress, confirmedPlayCounts }) => (
          <>
            <Game
              puzzle={page.puzzle}
              puzzleNumber={page.number}
              puzzleUrl={page.puzzleUrl}
              progress={progress}
              onProgress={onProgress}
            />
            <OnceYourPlayCounts
              game={page.game}
              date={page.date}
              confirmedPlayCounts={confirmedPlayCounts}
              waitsForTheFinish={bundle.resultsWaitForTheFinish === true}
            >
              {(delayReveal) => (
                <>
                  <HowEveryoneDid
                    game={page.game}
                    date={page.date}
                    delayReveal={delayReveal}
                    PuzzleStatsDetail={PuzzleStatsDetail}
                  />
                  {signedIn && (
                    <FriendsResults
                      game={page.game}
                      date={page.date}
                      delayReveal={delayReveal}
                      summarizeOutcome={summarizeOutcome}
                    />
                  )}
                </>
              )}
            </OnceYourPlayCounts>
          </>
        )}
      </SavedProgress>
      <p className="mt-8 text-center text-sm">
        <Link to={archiveMonthPath(page.game, monthOf(page.date))} className="font-medium text-stone-600 underline">
          {`More ${name} puzzles`}
        </Link>
      </p>
    </>
  );
}
