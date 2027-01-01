import { Link } from "react-router";

import { gameBySlug, type GameSlug, games } from "../../games/catalog";
import type { Board, BoardRow, BoardView, GameStreak } from "../../server/friends/leaderboard";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "../components/IconTooltip";
import { GameIcon } from "../games/icons";
import { CARD_CLASS } from "./classes";

/**
 * This week's board: you and the people you follow, ranked by puzzles done on their day, with each game's current
 * streak; all games together, or one game's (a row of game icons, scrolling sideways on a phone).
 */
export function Leaderboard({ board }: { board: Board }) {
  return (
    <section aria-labelledby="this-week" className={`min-w-0 ${CARD_CLASS}`}>
      <h2 id="this-week" className="font-semibold">
        This week
      </h2>
      <p className="text-sm text-stone-600">Puzzles done on their day, Monday to Sunday, and current streaks.</p>
      <nav aria-label="Games on the board" className="-mx-1 mt-2 flex gap-1 overflow-x-auto px-1">
        <Link
          to="/friends"
          aria-current={board.view === "all" ? "page" : undefined}
          className={viewLinkClass(board.view === "all", "px-3")}
        >
          All games
        </Link>
        {games.map(({ slug }) => (
          <GameViewLink key={slug} game={slug} current={board.view === slug} />
        ))}
      </nav>
      {board.following === 0 ? (
        <p className="mt-3 text-stone-600">Add friends to see how you compare.</p>
      ) : (
        <ol aria-label="Standings this week" className="mt-2 divide-y divide-stone-200">
          {board.rows.map((row) => (
            <BoardRowItem key={row.id ?? "you"} row={row} view={board.view} />
          ))}
        </ol>
      )}
    </section>
  );
}

/** One game's board, shown as the game's icon, named by its tooltip. */
function GameViewLink({ game, current }: { game: GameSlug; current: boolean }) {
  const { triggerProps, tooltip } = useIconTooltip(gameBySlug[game].name);
  return (
    <Link
      to={`/friends?game=${game}`}
      aria-current={current ? "page" : undefined}
      {...triggerProps}
      className={`${viewLinkClass(current, "w-11 justify-center")} ${TOOLTIP_ANCHOR_CLASS}`}
    >
      <GameIcon game={game} />
      {tooltip}
    </Link>
  );
}

function viewLinkClass(current: boolean, shape: string): string {
  const look = current ? "bg-stone-900 text-white" : "hover:bg-stone-100";
  return `inline-flex min-h-11 shrink-0 items-center rounded-full ${shape} font-medium ${look}`;
}

function BoardRowItem({ row, view }: { row: BoardRow; view: BoardView }) {
  return (
    <li className="flex min-h-11 items-center gap-3 py-2">
      <span className="w-6 shrink-0 text-right text-stone-500 tabular-nums">{row.rank ?? "–"}</span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${row.you ? "font-semibold" : ""}`}>{row.name}</span>
        {view === "all" && row.streaks.length > 0 && <Streaks streaks={row.streaks} />}
      </span>
      {view !== "all" && <StreakLength streak={row.streaks[0]} />}
      <span className="w-6 shrink-0 text-right font-semibold tabular-nums">
        {row.done}
        <span className="sr-only">{row.done === 1 ? " puzzle done this week" : " puzzles done this week"}</span>
      </span>
    </li>
  );
}

/** Under a name on the all-games board: each game with a current streak, as its icon and length. */
function Streaks({ streaks }: { streaks: GameStreak[] }) {
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-stone-600">
      {streaks.map(({ game, length }) => (
        <span key={game} className="inline-flex items-center gap-1">
          <GameIcon game={game} className="size-4 shrink-0" />
          <span className="tabular-nums">{length}</span>
          <span className="sr-only">{` day ${gameBySlug[game].name} streak`}</span>
        </span>
      ))}
    </span>
  );
}

function StreakLength({ streak }: { streak: GameStreak | undefined }) {
  return (
    <span className="shrink-0 text-sm text-stone-600 tabular-nums">
      {streak ? `${streak.length}-day streak` : "No streak"}
    </span>
  );
}
