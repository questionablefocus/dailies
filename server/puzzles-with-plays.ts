import type { GameSlug } from "../games/catalog";
import type { OutcomeOf } from "../games/rules";
import type { PlayStatus, PlaySummaryOf } from "./plays/plays";
import type { PublishedPuzzleSummary } from "./puzzles/puzzle-catalog";
import type { Services } from "./services";
import type { CalendarDate, DateRange } from "./shared/calendar-date";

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
 * A game's puzzles published in `dates`, newest first, each with the player's play of it, if any: the lists of
 * puzzles the home page and the archive show. Reads the puzzles from the Puzzle Catalog and the player's plays in
 * those dates from Plays, in parallel, and matches them by date.
 */
export async function puzzlesWithPlaysBetween<G extends GameSlug>(
  services: Pick<Services, "puzzles" | "plays">,
  playerId: string,
  game: G,
  dates: DateRange,
): Promise<PuzzleWithPlay<G>[]> {
  const [published, plays] = await Promise.all([
    services.puzzles.listPublished(game, dates.from, dates.to),
    services.plays.listBetween(playerId, game, dates),
  ]);
  return withPlays(published, plays);
}

/** Pairs published puzzles (newest first) with a player's plays of them, matched by puzzle date. */
export function withPlays<G extends GameSlug>(
  published: readonly PublishedPuzzleSummary[],
  plays: readonly PlaySummaryOf<G>[],
): PuzzleWithPlay<G>[] {
  const playsByDate = new Map(plays.map((play) => [play.puzzleDate, play]));
  return published.toReversed().map(({ date, number }) => {
    const play = playsByDate.get(date);
    return { date, number, play: play ? { status: play.status, outcome: play.outcome } : null };
  });
}
