import type { GameSlug } from "../games/catalog";
import type { OutcomeOf } from "../games/rules";
import type { PlayStatus } from "./plays/play-repository";
import type { PlaySummaryOf } from "./plays/plays";
import type { PublishedPuzzleSummary } from "./puzzles/puzzle-catalog";
import type { CalendarDate } from "./shared/calendar-date";

/** How far a player has got with a puzzle of game `G`: finished or not, from the game's rules, and its outcome. */
export interface PlaySoFar<G extends GameSlug> {
  status: PlayStatus;
  outcome: OutcomeOf<G>;
}

/** A published puzzle and the player's play of it, if any. */
export interface PuzzleWithPlay<G extends GameSlug> {
  date: CalendarDate;
  number: number;
  play: PlaySoFar<G> | null;
}

/**
 * Each published puzzle with the player's play of it, if any, newest first: the lists of puzzles the home page and the
 * archive show. The puzzles come from the Puzzle Catalog and the plays from Plays, matched here by date.
 */
export function puzzlesWithPlays<G extends GameSlug>(
  published: readonly PublishedPuzzleSummary[],
  plays: readonly PlaySummaryOf<G>[],
): PuzzleWithPlay<G>[] {
  const playsByDate = new Map(plays.map((play) => [play.puzzleDate, play]));
  return published.toReversed().map(({ date, number }) => {
    const play = playsByDate.get(date);
    return { date, number, play: play ? { status: play.status, outcome: play.outcome } : null };
  });
}
