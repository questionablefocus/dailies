import type { GameSlug } from "../../games/catalog";
import { accountPlayerId } from "../players/players";
import { type CalendarDate, weekAround } from "../shared/calendar-date";
import type { FollowedAccount } from "../social/social";
import type { Standing } from "../stats/standings";
import type { Stats } from "../stats/stats";

/** Which board: every game together, or one game's. */
export type BoardView = "all" | GameSlug;

/** One person on the board: you, or someone you follow. */
export interface BoardRow {
  /** Their public ID, or "you" for your own row. */
  id: string;
  name: string;
  you: boolean;
  /** Their place, shared with anyone tied, or null when they've done nothing this week in this view. */
  rank: number | null;
  /** Puzzles dated this week done on their day: every game's, or the one game's. */
  done: number;
  /** On one game's board, their current streak in it (0 for none); always 0 on every game's, as no streak spans games. */
  streak: number;
}

/** Someone on the board before the board is ranked. */
export type UnrankedRow = Omit<BoardRow, "rank">;

export interface Board {
  view: BoardView;
  /** How many people you follow, as the rows beside yours. */
  following: number;
  rows: BoardRow[];
}

/**
 * The Friends board (PLAN.md §1.9 "The leaderboard"): you and the people you follow this week, in one view, from
 * everyone's standings in one query. Others' streaks are judged by the earliest date on Earth, the same for everyone
 * looking at that moment; yours by your own today, as your stats page judges it. It reads no plays: your standing is
 * kept up to date by your saves and repaired by your home and stats pages.
 */
export async function boardFor(
  stats: Pick<Stats, "standingsOf">,
  followed: readonly FollowedAccount[],
  viewer: { accountId: string; displayName: string; today: CalendarDate },
  view: BoardView,
  now: Date,
): Promise<Board> {
  const you = accountPlayerId(viewer.accountId);
  const standings = await stats.standingsOf(
    [you, ...followed.map(({ accountId }) => accountPlayerId(accountId))],
    weekAround(viewer.today),
    now,
    { playerId: you, today: viewer.today },
  );
  const rows = [
    rowOf({ id: "you", name: viewer.displayName, you: true }, standings.get(you) ?? [], view),
    ...followed.map(({ accountId, person }) =>
      rowOf(
        { id: person.publicId, name: person.displayName, you: false },
        standings.get(accountPlayerId(accountId)) ?? [],
        view,
      ),
    ),
  ];
  return { view, following: followed.length, rows: ranked(rows) };
}

function rowOf(person: Pick<BoardRow, "id" | "name" | "you">, standings: Standing[], view: BoardView): UnrankedRow {
  if (view === "all") {
    return { ...person, done: standings.reduce((total, standing) => total + standing.doneInTheWeek, 0), streak: 0 };
  }
  const inGame = standings.find((standing) => standing.game === view);
  return { ...person, done: inGame?.doneInTheWeek ?? 0, streak: inGame?.currentStreak ?? 0 };
}

/**
 * The rows in board order with their ranks: first everyone who's done something this week in this view, by how much,
 * then by streak (which only one game's view has), ties sharing a rank (1, 1, 3) with you first within yours, then by
 * name; then everyone else, unranked, you first, then by name, so everyone you follow is always there.
 */
export function ranked(rows: readonly UnrankedRow[]): BoardRow[] {
  const behind = (a: UnrankedRow, b: UnrankedRow) => b.done - a.done || b.streak - a.streak;
  const youThenName = (a: UnrankedRow, b: UnrankedRow) => Number(b.you) - Number(a.you) || a.name.localeCompare(b.name);
  const someDone = rows.filter((row) => row.done > 0).toSorted((a, b) => behind(a, b) || youThenName(a, b));
  const noneDone = rows.filter((row) => row.done === 0).toSorted(youThenName);
  let rank = 0;
  const withRanks = someDone.map((row, index) => {
    if (index === 0 || behind(someDone[index - 1]!, row) !== 0) rank = index + 1;
    return Object.assign({}, row, { rank });
  });
  return [...withRanks, ...noneDone.map((row) => Object.assign({}, row, { rank: null }))];
}
