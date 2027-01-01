import { useCallback } from "react";

import type { GameSlug } from "../../games/rules";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { PuzzleStatsDetail } from "../games/game-ui";
import { useLoadOnce, waitFor } from "./load-once";
import type { FadeIn } from "./OnceYourPlayCounts";
import { fetchPuzzleStats } from "./puzzle-stats-client";
import { ResultsPanel } from "./ResultsPanel";

/** How many times in a row to ask again after the server says there have been too many asks, before giving up. */
const MOST_SLOW_DOWNS = 3;

/**
 * Everyone's stats for the puzzle, with the player's result as the server counted it, picked out by each game's UI.
 * Shown once the player's own confirmed play counts (`OnceYourPlayCounts`), so the stats always count it.
 */
export function HowEveryoneDid<G extends GameSlug>({
  game,
  date,
  fadeIn,
  PuzzleStatsDetail,
}: {
  game: G;
  date: CalendarDate;
  fadeIn: FadeIn | undefined;
  PuzzleStatsDetail: PuzzleStatsDetail<G>;
}) {
  const load = useCallback((signal: AbortSignal) => statsAskingAgainWhenTooMany(game, date, signal), [game, date]);
  const { loaded, tryAgain } = useLoadOnce(load);
  return (
    <ResultsPanel
      headingId="how-everyone-did"
      title="How everyone did"
      failedText="Couldn't load how everyone did."
      fadeIn={fadeIn}
      loaded={loaded}
      tryAgain={tryAgain}
    >
      {(answer) => <PuzzleStatsDetail stats={answer.stats} yourOutcome={answer.yourOutcome} />}
    </ResultsPanel>
  );
}

/**
 * Everyone's stats for a puzzle. When the server says there have been too many asks, the same ask is made again once
 * it says to, up to `MOST_SLOW_DOWNS` times; after that it fails like any failed ask.
 */
async function statsAskingAgainWhenTooMany<G extends GameSlug>(
  game: G,
  date: CalendarDate,
  signal: AbortSignal,
): Promise<PuzzleStatsAnswerOf<G>> {
  for (let slowDowns = 0; ; slowDowns += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each ask waits for the one before it to be refused
    const reply = await fetchPuzzleStats(game, date, signal);
    if ("answer" in reply) return reply.answer;
    if (slowDowns === MOST_SLOW_DOWNS) throw new Error("The server kept saying there were too many asks");
    // oxlint-disable-next-line no-await-in-loop -- as the server asked
    await waitFor(reply.askAgainAfterMs, signal);
  }
}
