import { Link } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { ArchiveMonth } from "../../server/archive/archive-month";
import { type CalendarMonth, monthsByYear, yearOf } from "../../server/shared/calendar-month";
import { formatMonth, formatShortMonth } from "../components/puzzle-date";
import { PuzzleList } from "../components/PuzzleList";
import { gameUis } from "../games";
import { GameIcon } from "../games/icons";

type LaunchedArchiveMonth = Extract<ArchiveMonth, { launched: true }>;

/** One game's archive for a month: the month's puzzles, links to the months either side, and every month. */
export function ArchiveMonthPage({ archive }: { archive: ArchiveMonth }) {
  const { name } = gameBySlug[archive.game];
  return (
    <>
      <h1 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
        <GameIcon game={archive.game} className="size-7 shrink-0" />
        <span>
          {`${name} `}
          <span className="font-normal text-stone-500">
            {"· "}
            <Link to="/archive" className="underline">
              Archive
            </Link>
          </span>
        </span>
      </h1>
      {archive.launched ? (
        <MonthOfPuzzles archive={archive} />
      ) : (
        <p className="text-stone-600">{`No ${name} puzzles yet.`}</p>
      )}
    </>
  );
}

function MonthOfPuzzles({ archive }: { archive: LaunchedArchiveMonth }) {
  const { game, month, months, puzzles, today } = archive;
  const shownAt = months.indexOf(month);
  return (
    <>
      <nav aria-label="Months" className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <span>{shownAt > 0 && <MonthStep game={game} month={months[shownAt - 1]!} direction="older" />}</span>
        <h2 className="text-lg font-semibold">{formatMonth(month)}</h2>
        <span className="text-right">
          {shownAt < months.length - 1 && <MonthStep game={game} month={months[shownAt + 1]!} direction="newer" />}
        </span>
      </nav>
      {puzzles.length === 0 ? (
        <p className="text-stone-600">No puzzles this month.</p>
      ) : (
        <PuzzleList
          game={game}
          puzzles={puzzles}
          today={today}
          label={`${gameBySlug[game].name} puzzles, ${formatMonth(month)}`}
        />
      )}
      <AllMonths game={game} months={months} shown={month} />
    </>
  );
}

/**
 * A link to the month before or after, shown short ("← Nov") and named from what's shown, so voice control can say
 * "click Nov" ("Nov 2026, older").
 */
function MonthStep({ game, month, direction }: { game: GameSlug; month: CalendarMonth; direction: "older" | "newer" }) {
  return (
    <Link
      to={archiveMonthPath(game, month)}
      className={`inline-flex min-h-11 items-center gap-1 px-2 font-medium ${gameUis[game].theme.text}`}
    >
      {direction === "older" && <span aria-hidden="true">←</span>}
      {formatShortMonth(month)}
      <span className="sr-only">{` ${yearOf(month)}, ${direction}`}</span>
      {direction === "newer" && <span aria-hidden="true">→</span>}
    </Link>
  );
}

/** Every month the game has had puzzles in, a row of months per year, newest year first. */
function AllMonths({ game, months, shown }: { game: GameSlug; months: CalendarMonth[]; shown: CalendarMonth }) {
  return (
    <section aria-labelledby="all-months" className="mt-8">
      <h2 id="all-months" className="mb-2 font-semibold">
        All months
      </h2>
      <ul className="space-y-3">
        {monthsByYear(months).map(({ year, months: monthsOfYear }) => (
          <li key={year}>
            <h3 className="mb-1 text-sm text-stone-500">{year}</h3>
            <ul aria-label={year} className="grid grid-cols-6 gap-1">
              {monthsOfYear.map((month) => (
                <li key={month}>
                  <Link
                    to={archiveMonthPath(game, month)}
                    aria-current={month === shown ? "page" : undefined}
                    className={`flex min-h-11 items-center justify-center rounded-md text-sm ${
                      month === shown ? gameUis[game].theme.fill : "bg-white hover:bg-stone-100"
                    }`}
                  >
                    {formatShortMonth(month)}
                    <span className="sr-only">{` ${year}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function archiveMonthPath(game: GameSlug, month: CalendarMonth): string {
  return `/archive/${game}/${month}`;
}
