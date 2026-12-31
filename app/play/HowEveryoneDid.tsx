import { useCallback, useEffect, useRef, useState } from "react";

import { GameButton } from "~/components/GameButton";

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
  const puzzleKey = `${game}:${date}`;
  const [trackedKey, setTrackedKey] = useState(puzzleKey);
  const [wasAlreadyConfirmed, setWasAlreadyConfirmed] = useState(confirmedPlayCounts);
  if (trackedKey !== puzzleKey) {
    setTrackedKey(puzzleKey);
    setWasAlreadyConfirmed(confirmedPlayCounts);
  }
  if (!confirmedPlayCounts) return null;
  const delayReveal = game === "word-guess" && !wasAlreadyConfirmed;
  return <PuzzleStatsPanel key={puzzleKey} game={game} date={date} delayReveal={delayReveal} />;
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
  const inFlight = useRef<AbortController>(undefined);

  const load = useCallback(
    (slowDowns = 0) => {
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;
      const fail = () => {
        if (controller.signal.aborted) return;
        setLoaded({ status: "failed" });
      };
      fetchPuzzleStats(game, date, controller.signal).then((reply) => {
        if (controller.signal.aborted) return;
        if ("answer" in reply) setLoaded({ status: "loaded", answer: reply.answer });
        else if (slowDowns < MOST_SLOW_DOWNS) setAskAgain({ slowDowns: slowDowns + 1, afterMs: reply.askAgainAfterMs });
        else fail();
      }, fail);
    },
    [game, date],
  );

  useEffect(() => {
    load();
    return () => {
      inFlight.current?.abort();
      inFlight.current = undefined;
    };
  }, [load]);

  useEffect(() => {
    if (askAgain === undefined) return undefined;
    const timer = setTimeout(() => load(askAgain.slowDowns), askAgain.afterMs);
    return () => clearTimeout(timer);
  }, [askAgain, load]);

  const tryAgain = useCallback(() => {
    setAskAgain(undefined);
    setLoaded({ status: "loading" });
    load();
  }, [load]);

  return { loaded, tryAgain };
}

function PuzzleStatsPanel<G extends GameSlug>({
  game,
  date,
  delayReveal,
}: {
  game: G;
  date: CalendarDate;
  delayReveal: boolean;
}) {
  const { loaded, tryAgain } = usePuzzleStats(game, date);

  return (
    <section
      aria-labelledby="how-everyone-did"
      className={`mt-6 rounded-lg border border-stone-200 bg-white p-4${delayReveal ? " motion-safe:animate-results-in" : ""}`}
    >
      <h2 id="how-everyone-did" className="text-lg font-semibold">
        How everyone did
      </h2>
      {loaded.status === "loading" && <p className="mt-2 text-stone-600">Loading…</p>}
      {loaded.status === "failed" && (
        <div role="alert" className="mt-2 flex items-center gap-3 text-stone-700">
          <p>Couldn't load how everyone did.</p>
          <GameButton onClick={tryAgain} className="rounded-full border-2 border-stone-300 px-4 py-1 font-medium">
            Try again
          </GameButton>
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
