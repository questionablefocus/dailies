import { useCallback, useEffect, useState } from "react";

import type { GameSlug } from "../../games/rules";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { gameUis } from "../games";
import { fetchPuzzleStats } from "./puzzle-stats-client";

interface HowEveryoneDidProps<G extends GameSlug> {
  game: G;
  date: CalendarDate;
  /** True once the player's play, as the server has confirmed it, counts toward the streak, so the stats count it. */
  confirmedPlayCounts: boolean;
}

/**
 * Everyone's stats for the puzzle, shown once the player's own confirmed play counts toward the streak (a finished
 * Guesswork, a solved Target, Sum Strike or Sudoku, or a done Wordsmith). Loaded only once the server has that play,
 * with the player's result, as the server counted it, picked out by each game's UI.
 */
export function HowEveryoneDid<G extends GameSlug>({ game, date, confirmedPlayCounts }: HowEveryoneDidProps<G>) {
  if (!confirmedPlayCounts) return null;
  return <PuzzleStatsPanel game={game} date={date} />;
}

type LoadedStats<G extends GameSlug> =
  | { status: "loading" }
  | { status: "loaded"; answer: PuzzleStatsAnswerOf<G> }
  | { status: "failed" };

/** How many times in a row to ask again after the server says there have been too many asks, before giving up. */
const MOST_SLOW_DOWNS = 3;

/**
 * Everyone's stats for a puzzle, which always count the player's own saved play. When the server says there have been
 * too many asks, the same ask is made again once it says to, up to `MOST_SLOW_DOWNS` times; after that it's given up
 * like a failed ask.
 */
function usePuzzleStats<G extends GameSlug>(game: G, date: CalendarDate) {
  const [loaded, setLoaded] = useState<LoadedStats<G>>({ status: "loading" });
  const [askAgain, setAskAgain] = useState<{ slowDowns: number; afterMs: number }>();

  const load = useCallback(
    (slowDowns = 0) => {
      const fail = () => setLoaded({ status: "failed" });
      fetchPuzzleStats(game, date).then((reply) => {
        if ("answer" in reply) setLoaded({ status: "loaded", answer: reply.answer });
        else if (slowDowns < MOST_SLOW_DOWNS) setAskAgain({ slowDowns: slowDowns + 1, afterMs: reply.askAgainAfterMs });
        else fail();
      }, fail);
    },
    [game, date],
  );

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (askAgain === undefined) return undefined;
    const timer = setTimeout(() => load(askAgain.slowDowns), askAgain.afterMs);
    return () => clearTimeout(timer);
  }, [askAgain, load]);

  const tryAgain = useCallback(() => {
    setLoaded({ status: "loading" });
    load();
  }, [load]);

  return { loaded, tryAgain };
}

function PuzzleStatsPanel<G extends GameSlug>({ game, date }: { game: G; date: CalendarDate }) {
  const { loaded, tryAgain } = usePuzzleStats(game, date);

  return (
    <section
      aria-labelledby="how-everyone-did"
      className="mt-6 rounded-lg border border-stone-200 bg-white p-4 motion-safe:animate-results-in"
    >
      <h2 id="how-everyone-did" className="text-lg font-semibold">
        How everyone did
      </h2>
      {loaded.status === "loading" && <p className="mt-2 text-stone-600">Loading…</p>}
      {loaded.status === "failed" && (
        <div role="alert" className="mt-2 flex items-center gap-3 text-stone-700">
          <p>Couldn't load how everyone did.</p>
          <button
            type="button"
            onClick={tryAgain}
            className="rounded-full border-2 border-stone-300 px-4 py-1 font-medium"
          >
            Try again
          </button>
        </div>
      )}
      {loaded.status === "loaded" && <PuzzleStatsDetailFor answer={loaded.answer} />}
    </section>
  );
}

/** The game's own rendering of the stats, picking out the player's outcome. */
function PuzzleStatsDetailFor<G extends GameSlug>({ answer }: { answer: PuzzleStatsAnswerOf<G> }) {
  const { PuzzleStatsDetail } = gameUis[answer.stats.game];
  return <PuzzleStatsDetail stats={answer.stats} yourOutcome={answer.yourOutcome} />;
}
