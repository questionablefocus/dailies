import { type GameSlug, games } from "../../games/catalog";
import { accountPlayerId } from "../players/players";
import type { Services } from "../services";
import { type CalendarDate, type DateRange, weekAround } from "../shared/calendar-date";
import type { Standing } from "../stats/standings";

/** Which board: every game together, or one game's. */
export type BoardView = "all" | GameSlug;

/** A game with a current streak, and its length. */
export interface GameStreak {
  game: GameSlug;
  length: number;
}

/** One person on the board: you, or someone you follow. */
export interface BoardRow {
  /** The person's public ID, or null for you. */
  id: string | null;
  name: string;
  you: boolean;
  /** Their place, shared with anyone tied, or null when they've done nothing this week in this view. */
  rank: number | null;
  /** Puzzles dated this week done on their day: every game's, or the one game's. */
  done: number;
  /** Each game with a current streak, in catalog order; in one game's view, that game's alone. */
  streaks: GameStreak[];
}

export interface Board {
  view: BoardView;
  week: DateRange;
  /** How many people you follow, as the rows beside you. */
  following: number;
  rows: BoardRow[];
}

/**
 * The Friends board (PLAN.md §1.9 "The leaderboard"): you and the people you follow this week, in one view. Others'
 * streaks and counts come from their standings, the same for everyone looking at that moment; yours come from your own
 * plays by your own today, as your stats page counts them, reading which also repairs your standing first.
 */
export async function leaderboardFor(
  services: Pick<Services, "social" | "stats">,
  viewer: { accountId: string; today: CalendarDate },
  view: BoardView,
  now: Date,
): Promise<Board> {
  const you = accountPlayerId(viewer.accountId);
  const [followed, yourStreaks] = await Promise.all([
    services.social.followedAccounts(viewer.accountId),
    services.stats.currentStreaks(you, viewer.today),
  ]);
  const week = weekAround(viewer.today);
  const standings = await services.stats.standingsOf(
    [you, ...followed.map(({ accountId }) => accountPlayerId(accountId))],
    week,
    now,
  );
  const yourStandings = (standings.get(you) ?? []).map(({ game, doneInTheWeek }): Standing => ({
    game,
    doneInTheWeek,
    currentStreak: yourStreaks[game],
  }));
  const rows = [
    rowOf({ id: null, name: "You", you: true }, yourStandings, view),
    ...followed.map(({ accountId, person }) =>
      rowOf(
        { id: person.publicId, name: person.displayName, you: false },
        standings.get(accountPlayerId(accountId)) ?? [],
        view,
      ),
    ),
  ];
  return { view, week, following: followed.length, rows: ranked(rows, view) };
}

function rowOf(person: Pick<BoardRow, "id" | "name" | "you">, standings: Standing[], view: BoardView): BoardRow {
  const shown = view === "all" ? standings : standings.filter((standing) => standing.game === view);
  const byGame = new Map(shown.map((standing) => [standing.game, standing]));
  return {
    ...person,
    rank: null,
    done: shown.reduce((total, standing) => total + standing.doneInTheWeek, 0),
    streaks: games.flatMap(({ slug }) => {
      const length = byGame.get(slug)?.currentStreak ?? 0;
      return length > 0 ? [{ game: slug, length }] : [];
    }),
  };
}

/**
 * The rows in board order with their ranks: by puzzles done this week (and, in one game's view, then its streak),
 * ties sharing a rank (1, 1, 3) with you first within yours, then by name; then everyone with nothing this week in this
 * view, unranked, you first, then by name, so everyone you follow is always there.
 */
export function ranked(rows: readonly BoardRow[], view: BoardView): BoardRow[] {
  const score = (row: BoardRow) => [row.done, view === "all" ? 0 : (row.streaks[0]?.length ?? 0)] as const;
  const ahead = (a: BoardRow, b: BoardRow) => {
    const [[aDone, aStreak], [bDone, bStreak]] = [score(a), score(b)];
    return bDone - aDone || bStreak - aStreak;
  };
  const inOrder = rows.toSorted(
    (a, b) =>
      Number(b.done > 0) - Number(a.done > 0) ||
      (a.done > 0 ? ahead(a, b) : 0) ||
      Number(b.you) - Number(a.you) ||
      a.name.localeCompare(b.name),
  );
  const rankOf = (row: BoardRow) =>
    row.done > 0 ? 1 + inOrder.filter((other) => other.done > 0 && ahead(other, row) < 0).length : null;
  return inOrder.map((row) => Object.assign({}, row, { rank: rankOf(row) }));
}
