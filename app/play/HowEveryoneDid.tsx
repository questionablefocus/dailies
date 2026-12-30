import { useCallback, useEffect, useMemo, useState } from "react";

import type { ProgressRules } from "../../games/game-rules";
import type { GameSlug } from "../../games/rules";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { gameUis } from "../games";
import { playCounts } from "./play-counts";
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
 * Guesswork, a solved Target or Sum Strike, or a done Wordsmith). Loaded only once the server has that play, with the player's result, as
 * the server counted it, picked out by each game's UI.
 */
export function HowEveryoneDid<Puzzle, Progress>({
  rules,
  puzzle,
  date,
  confirmedProgress,
}: HowEveryoneDidProps<Puzzle, Progress>) {
  const counts = useMemo(() => playCounts(rules, puzzle, confirmedProgress), [rules, puzzle, confirmedProgress]);
  if (!counts) return null;
  return <PuzzleStatsPanel game={rules.game} date={date} />;
}

type LoadedStats<G extends GameSlug> =
  | { status: "loading" }
  | { status: "loaded"; answer: PuzzleStatsAnswerOf<G>; attempt: number }
  | { status: "failed" };

/** How many times to ask for stats that count the player's play before showing them as they are. */
const MOST_ATTEMPTS = 3;

/** How many times in a row to ask again after the server says there have been too many asks, before giving up. */
const MOST_SLOW_DOWNS = 3;

/**
 * Everyone's stats for a puzzle. While the server hasn't counted the player's play yet, each answer schedules the
 * next ask, once it will recount, up to `MOST_ATTEMPTS` asks in all. When the server says there have been too many
 * asks, the same ask is made again once it says to, up to `MOST_SLOW_DOWNS` times; after that it's given up like a
 * failed ask.
 */
function usePuzzleStats<G extends GameSlug>(game: G, date: CalendarDate) {
  const [loaded, setLoaded] = useState<LoadedStats<G>>({ status: "loading" });
  const [askAgain, setAskAgain] = useState<{ attempt: number; slowDowns: number; afterMs: number }>();

  const load = useCallback(
    (attempt: number, slowDowns = 0) => {
      // A failed ask again keeps the stats already shown, as they are, and stops asking.
      const giveUp = () =>
        setLoaded((current) =>
          attempt > 1 && current.status === "loaded" ? { ...current, attempt: MOST_ATTEMPTS } : { status: "failed" },
        );
      fetchPuzzleStats(game, date).then((reply) => {
        if ("answer" in reply) setLoaded({ status: "loaded", answer: reply.answer, attempt });
        else if (slowDowns < MOST_SLOW_DOWNS)
          setAskAgain({ attempt, slowDowns: slowDowns + 1, afterMs: reply.askAgainAfterMs });
        else giveUp();
      }, giveUp);
    },
    [game, date],
  );

  useEffect(() => load(1), [load]);

  useEffect(() => {
    if (askAgain === undefined) return undefined;
    const timer = setTimeout(() => load(askAgain.attempt, askAgain.slowDowns), askAgain.afterMs);
    return () => clearTimeout(timer);
  }, [askAgain, load]);

  useEffect(() => {
    if (loaded.status !== "loaded" || loaded.answer.yourPlayCounted || loaded.attempt >= MOST_ATTEMPTS) {
      return undefined;
    }
    const timer = setTimeout(() => load(loaded.attempt + 1), ASK_AGAIN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [loaded, load]);

  const tryAgain = useCallback(() => {
    setLoaded({ status: "loading" });
    load(1);
  }, [load]);

  const updating = loaded.status === "loaded" && !loaded.answer.yourPlayCounted && loaded.attempt < MOST_ATTEMPTS;
  return { loaded, updating, tryAgain };
}

function PuzzleStatsPanel<G extends GameSlug>({ game, date }: { game: G; date: CalendarDate }) {
  const { loaded, updating, tryAgain } = usePuzzleStats(game, date);

  return (
    <section
      aria-labelledby="how-everyone-did"
      className="mt-6 rounded-lg border border-stone-200 bg-white p-4 motion-safe:animate-results-in"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="how-everyone-did" className="text-lg font-semibold">
          How everyone did
        </h2>
        {updating && <p className="text-sm text-stone-500">Updating…</p>}
      </div>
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

/** The game's own rendering of the stats, picking out the player's outcome only once the stats count it. */
function PuzzleStatsDetailFor<G extends GameSlug>({ answer }: { answer: PuzzleStatsAnswerOf<G> }) {
  const { PuzzleStatsDetail } = gameUis[answer.stats.game];
  return <PuzzleStatsDetail stats={answer.stats} yourOutcome={answer.yourPlayCounted ? answer.yourOutcome : null} />;
}
