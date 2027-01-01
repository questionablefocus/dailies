import { Link } from "react-router";

import { gameBySlug, type GameSlug, games } from "../../games/catalog";
import { type Board, type BoardRow, type GameStreak, streakIn } from "../../server/friends/leaderboard";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "../components/IconTooltip";
import { gameUis } from "../games";
import { GameIcon, ICON_STROKE } from "../games/icons";
import { CARD_CLASS } from "./classes";

/**
 * This week's board: you and the people you follow, ranked by puzzles done on their day, with each game's current
 * streak; all games together, or one game's (from a row of game icons, scrolling sideways on a phone).
 */
export function Leaderboard({ board }: { board: Board }) {
  const game = board.view === "all" ? undefined : board.view;
  return (
    <section aria-labelledby="this-week" className={`min-w-0 ${CARD_CLASS}`}>
      <h2 id="this-week" className="font-semibold">
        {game ? `${gameBySlug[game].name} this week` : "This week"}
      </h2>
      <p className="text-sm text-stone-600">Puzzles done on their day, Monday to Sunday, and current streaks.</p>
      {board.following === 0 ? (
        <p className="mt-3 text-stone-600">Add friends to see how you compare.</p>
      ) : (
        <>
          <GamePicker current={game} />
          <StreakIcons />
          <ol aria-label="Standings this week" className="board-rows divide-y divide-stone-200">
            {board.rows.map((row) =>
              game ? <OneGameRow key={row.id} row={row} game={game} /> : <AllGamesRow key={row.id} row={row} />,
            )}
          </ol>
        </>
      )}
    </section>
  );
}

/**
 * Every game's board, then each game's, as links. The row scrolls sideways on a phone, with room above and below for
 * the focus ring and below for the tooltips, which it would otherwise clip; that room overlaps the rows beneath.
 */
function GamePicker({ current }: { current: GameSlug | undefined }) {
  return (
    <nav aria-label="Games on the board" className="-mx-1 -mb-9 flex gap-1 overflow-x-auto px-1 pt-2 pb-11">
      <Link
        to="/friends"
        aria-current={current === undefined ? "page" : undefined}
        className={pickerLinkClass(current === undefined, "px-3")}
      >
        All games
      </Link>
      {games.map(({ slug }, index) => (
        <GamePickerLink key={slug} game={slug} current={current === slug} nearTheEnd={index >= games.length - 2} />
      ))}
    </nav>
  );
}

/**
 * One game's board, shown as the game's icon, named by its tooltip: lined up with the icon's end for the last icons, so
 * the row doesn't clip it on a narrow screen.
 */
function GamePickerLink({ game, current, nearTheEnd }: { game: GameSlug; current: boolean; nearTheEnd: boolean }) {
  const { triggerProps, tooltip } = useIconTooltip(gameBySlug[game].name, {
    placement: nearTheEnd ? "below-end" : "below",
  });
  return (
    <Link
      to={`/friends?game=${game}`}
      aria-current={current ? "page" : undefined}
      {...triggerProps}
      className={`${pickerLinkClass(current, "w-11 justify-center")} ${TOOLTIP_ANCHOR_CLASS}`}
    >
      <GameIcon game={game} />
      {tooltip}
    </Link>
  );
}

function pickerLinkClass(current: boolean, shape: string): string {
  const look = current ? "bg-stone-900 text-white" : "hover:bg-stone-100";
  return `inline-flex min-h-11 shrink-0 items-center rounded-full ${shape} font-medium ${look}`;
}

/** Short IDs for each game's icon on the board: every streak on a big board repeats one. */
const STREAK_ICON_IDS = Object.fromEntries(games.map(({ slug }, index) => [slug, `s${index}`])) as Record<
  GameSlug,
  string
>;

/** Each game's icon drawn once, for every streak on the board to point at (`<use>`), so a big board stays small. */
function StreakIcons() {
  return (
    <svg aria-hidden="true" focusable="false" className="absolute size-0 overflow-hidden">
      {games.map(({ slug }) => {
        const { Icon } = gameUis[slug];
        return (
          <symbol key={slug} id={STREAK_ICON_IDS[slug]} viewBox="0 0 24 24">
            <g {...ICON_STROKE}>
              <Icon />
            </g>
          </symbol>
        );
      })}
    </svg>
  );
}

function Rank({ rank }: { rank: number | null }) {
  return <span className="board-rank">{rank ?? "–"}</span>;
}

/**
 * A row's name, yours as "You" marked apart (bold, shaded, and said), so no one named "You" passes for you, and what a
 * screen reader says of the rest of the row: the week's count and any streaks, which are drawn for sight alone.
 */
function Name({ row, spokenAfter }: { row: BoardRow; spokenAfter: string }) {
  return (
    <span className={`block truncate${row.you ? " font-semibold" : ""}`}>
      {row.you ? "You" : row.name}
      <span className="sr-only">{`${row.you ? " (your own row)" : ""}: ${spokenAfter}`}</span>
    </span>
  );
}

/** Yours shaded, so it stands apart; the rows' layout is `.board-rows` and its parts' (`app.css`). */
function rowClass(row: BoardRow): string | undefined {
  return row.you ? "-mx-2 rounded-md bg-stone-100 px-2" : undefined;
}

const doneThisWeek = (done: number) => `${done} done this week`;

/** The week's count, for sight: the name's line says it for screen readers. */
function Done({ done }: { done: number }) {
  return (
    <span aria-hidden="true" className="board-done">
      {done}
    </span>
  );
}

/** A row of every game's board: the name with each game's current streak under it, and the week's count. */
function AllGamesRow({ row }: { row: BoardRow }) {
  const streaks = row.streaks.map(({ game, length }) => `${gameBySlug[game].name} ${length}`).join(", ");
  return (
    <li className={rowClass(row)}>
      <Rank rank={row.rank} />
      <span className="board-name">
        <Name row={row} spokenAfter={doneThisWeek(row.done) + (streaks ? `; day streaks: ${streaks}` : "")} />
        {row.streaks.length > 0 && <Streaks streaks={row.streaks} />}
      </span>
      <Done done={row.done} />
    </li>
  );
}

/** A row of one game's board: the name, that game's current streak, and its count this week. */
function OneGameRow({ row, game }: { row: BoardRow; game: GameSlug }) {
  const streak = streakIn(row, game);
  return (
    <li className={rowClass(row)}>
      <Rank rank={row.rank} />
      <span className="board-name">
        <Name row={row} spokenAfter={doneThisWeek(row.done)} />
      </span>
      <span className="shrink-0 text-sm text-stone-600 tabular-nums">
        {streak > 0 ? `${streak}-day streak` : "No streak"}
      </span>
      <Done done={row.done} />
    </li>
  );
}

/**
 * Under a name on every game's board: each game with a current streak, as its icon (the shared symbol) and length, for
 * sight alone. Written as one string rather than an element per icon, as a board at the caps has 606 of them: it holds
 * only the icons' own IDs and whole numbers, nothing anyone typed.
 */
function Streaks({ streaks }: { streaks: GameStreak[] }) {
  const drawn = streaks.map(({ game, length }) => `<svg><use href="#${STREAK_ICON_IDS[game]}"></use></svg>${length}`);
  return <span aria-hidden="true" className="board-streaks" dangerouslySetInnerHTML={{ __html: drawn.join("") }} />;
}
