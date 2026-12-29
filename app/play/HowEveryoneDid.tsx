import { useCallback, useEffect, useState } from "react";

import type { GameSlug } from "../../games/catalog";
import type { GameOutcome } from "../../games/game-outcomes";
import type { ProgressRules } from "../../games/progress-rules";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { PuzzleStats, PuzzleStatsOf } from "../../server/stats/stats";
import { gameUis } from "../games";
import { fetchPuzzleStats } from "./puzzle-stats-client";

interface HowEveryoneDidProps<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  puzzle: Puzzle;
  date: CalendarDate;
  /** The player's progress as the server has it, so the stats it sends back count it. */
  savedProgress: Progress;
}

/**
 * Everyone's stats for today's puzzle, shown once the player's own saved play counts toward the streak (a finished
 * Guesswork, or Wordsmith at Getting going). Loaded once the server has that play, so it is counted, with the
 * player's own result picked out by each game's UI.
 */
export function HowEveryoneDid<Puzzle, Progress>({
  rules,
  puzzle,
  date,
  savedProgress,
}: HowEveryoneDidProps<Puzzle, Progress>) {
  const yourOutcome = rules.outcomeOf(puzzle, savedProgress);
  if (!rules.countsTowardStreak(yourOutcome)) return null;
  return <PuzzleStatsPanel game={rules.game} date={date} yourOutcome={yourOutcome} />;
}

type LoadedStats = { status: "loading" } | { status: "loaded"; stats: PuzzleStats } | { status: "failed" };

function PuzzleStatsPanel({ game, date, yourOutcome }: { game: GameSlug; date: CalendarDate; yourOutcome: unknown }) {
  const [loaded, setLoaded] = useState<LoadedStats>({ status: "loading" });

  const load = useCallback(() => {
    fetchPuzzleStats(game, date).then(
      (stats) => setLoaded({ status: "loaded", stats }),
      () => setLoaded({ status: "failed" }),
    );
  }, [game, date]);

  useEffect(load, [load]);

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
      {loaded.status === "loaded" && (
        // The outcome came from this game's own rules (`rules.outcomeOf`), so it matches the stats' game.
        <PuzzleStatsDetailFor stats={loaded.stats} yourOutcome={yourOutcome as GameOutcome<typeof loaded.stats.game>} />
      )}
    </section>
  );
}

function PuzzleStatsDetailFor<G extends GameSlug>({
  stats,
  yourOutcome,
}: {
  stats: PuzzleStatsOf<G>;
  yourOutcome: GameOutcome<G>;
}) {
  const { PuzzleStatsDetail } = gameUis[stats.game];
  return <PuzzleStatsDetail stats={stats} yourOutcome={yourOutcome} />;
}
