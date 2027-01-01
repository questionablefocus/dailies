import { Link } from "react-router";

import { gameBySlug, type GameSlug, games } from "../../games/catalog";
import type { Board, BoardRow } from "../../server/friends/leaderboard";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "../components/IconTooltip";
import { GameIcon } from "../games/icons";
import { CARD_CLASS } from "./classes";

/**
 * This week's board: you and the people you follow, ranked by puzzles done on their day; all games together, or one
 * game's (picked from a row of game icons), which adds that game's current streak.
 */
export function Leaderboard({ board }: { board: Board }) {
  const game = board.view === "all" ? undefined : board.view;
  return (
    <section aria-labelledby="this-week" className={`min-w-0 ${CARD_CLASS}`}>
      <h2 id="this-week" className="text-lg font-semibold">
        {game ? `${gameBySlug[game].name} this week` : "This week"}
      </h2>
      <p className="text-sm text-stone-600">Puzzles done on the day</p>
      <GamePicker current={game} />
      <ol aria-label="Standings this week" className="board-rows divide-y divide-stone-200">
        {board.rows.map((row) =>
          game ? <OneGameRow key={row.id} row={row} /> : <AllGamesRow key={row.id} row={row} />,
        )}
      </ol>
    </section>
  );
}

/**
 * Every game's board, then each game's, as links: quiet chips under the heading, scrolling sideways when they don't
 * fit, with room above and below for the focus ring and below for the tooltips, which the row would otherwise clip;
 * that room overlaps the rows beneath.
 */
function GamePicker({ current }: { current: GameSlug | undefined }) {
  return (
    <nav aria-label="Games on the board" className="-mx-1 -mb-9 flex overflow-x-auto px-1 pt-2 pb-11">
      <Link
        to="/friends"
        aria-label="All games"
        aria-current={current === undefined ? "page" : undefined}
        className={pickerLinkClass(current === undefined, "px-3 text-sm")}
      >
        All
      </Link>
      {games.map(({ slug }) => (
        <GamePickerLink key={slug} game={slug} current={current === slug} />
      ))}
    </nav>
  );
}

/**
 * One game's board, shown as the game's icon, named by its tooltip: lined up with the icon's end and growing back over
 * the row (which "All" starts), so the row, which scrolls, never clips it on the right.
 */
function GamePickerLink({ game, current }: { game: GameSlug; current: boolean }) {
  const { triggerProps, tooltip } = useIconTooltip(gameBySlug[game].name, { placement: "below-end" });
  return (
    <Link
      to={`/friends?game=${game}`}
      aria-current={current ? "page" : undefined}
      {...triggerProps}
      className={`${pickerLinkClass(current, "w-11 justify-center")} ${TOOLTIP_ANCHOR_CLASS}`}
    >
      <GameIcon game={game} className="size-5 shrink-0" />
      {tooltip}
    </Link>
  );
}

function pickerLinkClass(current: boolean, shape: string): string {
  const look = current
    ? "bg-stone-100 text-stone-900 ring-1 ring-stone-600 ring-inset"
    : "text-stone-500 hover:bg-stone-100 hover:text-stone-900";
  return `inline-flex min-h-11 shrink-0 items-center rounded-full ${shape} font-medium ${look}`;
}

function Rank({ rank }: { rank: number | null }) {
  return <span className="board-rank">{rank ?? "–"}</span>;
}

/**
 * A row's name, yours as "You" marked apart (bold and shaded by the row's class, and said), so no one named "You"
 * passes for you, and what a screen reader says of the week's count, which is drawn for sight alone.
 */
function Name({ row }: { row: BoardRow }) {
  return (
    <span className="board-name">
      {row.you ? "You" : row.name}
      <span className="sr-only">{`${row.you ? " (your own row)" : ""}: ${row.done} done this week`}</span>
    </span>
  );
}

/**
 * Yours shaded, so it stands apart, and anyone with nothing this week quiet; the rows' layout is `.board-rows` and its
 * parts' (`app.css`).
 */
function rowClass(row: BoardRow): string | undefined {
  return `${row.you ? "board-you" : ""} ${row.rank === null ? "board-quiet" : ""}`.trim() || undefined;
}

/** The week's count, for sight: the name's line says it for screen readers. */
function Done({ done }: { done: number }) {
  return (
    <span aria-hidden="true" className="board-done">
      {done}
    </span>
  );
}

/** A row of every game's board: rank, name and the week's count. */
function AllGamesRow({ row }: { row: BoardRow }) {
  return (
    <li className={rowClass(row)}>
      <Rank rank={row.rank} />
      <Name row={row} />
      <Done done={row.done} />
    </li>
  );
}

/** A row of one game's board: rank, name, that game's current streak when there is one, and its count this week. */
function OneGameRow({ row }: { row: BoardRow }) {
  return (
    <li className={rowClass(row)}>
      <Rank rank={row.rank} />
      <Name row={row} />
      {row.streak > 0 && <span className="board-streak">{`${row.streak}-day streak`}</span>}
      <Done done={row.done} />
    </li>
  );
}
