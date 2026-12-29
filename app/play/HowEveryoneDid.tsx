import { useCallback, useEffect, useState } from "react";

import type { ProgressRules } from "../../games/game-rules";
import type { GameSlug } from "../../games/rules";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { gameUis } from "../games";
import { fetchPuzzleStats } from "./puzzle-stats-client";

/** How long to wait before asking again while the player's own play isn't counted yet (the server's recount limit). */
const ASK_AGAIN_AFTER_MS = 10_000;

interface HowEveryoneDidProps<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  puzzle: Puzzle;
  date: CalendarDate;
  /** The player's progress as the server has confirmed it, so the stats it sends back can count it. */
  confirmedProgress: Progress;
}

/**
 * Everyone's stats for the puzzle, shown once the player's own confirmed play counts toward the streak (a finished
 * Guesswork, or Wordsmith at Getting going). Loaded only once the server has that play, with the player's result, as
 * the server counted it, picked out by each game's UI.
 */
export function HowEveryoneDid<Puzzle, Progress>({
  rules,
  puzzle,
  date,
  confirmedProgress,
}: HowEveryoneDidProps<Puzzle, Progress>) {
  if (!rules.countsTowardStreak(rules.outcomeOf(puzzle, confirmedProgress))) return null;
  return <PuzzleStatsPanel game={rules.game} date={date} />;
}

type LoadedStats<G extends GameSlug> =
  | { status: "loading" }
  | { status: "loaded"; answer: PuzzleStatsAnswerOf<G> }
  | { status: "failed" };

function PuzzleStatsPanel<G extends GameSlug>({ game, date }: { game: G; date: CalendarDate }) {
  const [loaded, setLoaded] = useState<LoadedStats<G>>({ status: "loading" });

  const load = useCallback(() => {
    fetchPuzzleStats(game, date).then(
      (answer) => setLoaded({ status: "loaded", answer }),
      () => setLoaded({ status: "failed" }),
    );
  }, [game, date]);

  useEffect(load, [load]);

  // Until the server has counted the player's play, ask again once it will recount.
  const waitingToBeCounted = loaded.status === "loaded" && !loaded.answer.yourPlayCounted;
  useEffect(() => {
    if (!waitingToBeCounted) return undefined;
    const timer = setTimeout(load, ASK_AGAIN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waitingToBeCounted, load]);

  return (
    <section
      aria-labelledby="how-everyone-did"
      className="mt-6 rounded-lg border border-stone-200 bg-white p-4 motion-safe:animate-results-in"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="how-everyone-did" className="text-lg font-semibold">
          How everyone did
        </h2>
        {waitingToBeCounted && <p className="text-sm text-stone-500">Updating…</p>}
      </div>
      {loaded.status === "loading" && <p className="mt-2 text-stone-600">Loading…</p>}
      {loaded.status === "failed" && (
        <div role="alert" className="mt-2 flex items-center gap-3 text-stone-700">
          <p>Couldn't load how everyone did.</p>
          <button
            type="button"
            onClick={() => {
              setLoaded({ status: "loading" });
              load();
            }}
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

/** The game's own rendering of the stats, picking out the player's outcome only once the stats count it. */
function PuzzleStatsDetailFor<G extends GameSlug>({ answer }: { answer: PuzzleStatsAnswerOf<G> }) {
  const { PuzzleStatsDetail } = gameUis[answer.stats.game];
  const yourOutcome = answer.yourPlayCounted ? (answer.yourOutcome ?? undefined) : undefined;
  return <PuzzleStatsDetail stats={answer.stats} yourOutcome={yourOutcome} />;
}
