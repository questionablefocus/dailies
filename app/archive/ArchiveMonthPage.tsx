import { Link } from "react-router";

import { gameBySlug } from "../../games/catalog";
import type { ArchiveMonth } from "../../server/archive/archive-month";
import type { CalendarMonth } from "../../server/shared/calendar-month";
import { formatMonth, formatShortMonth } from "../components/puzzle-date";
import { PuzzleList } from "../components/PuzzleList";
import { gameUis } from "../games";
import { GameIcon } from "../games/icons";

/** One game's archive for a month: the month's puzzles, links to the months either side, and every month. */
export function ArchiveMonthPage({ archive }: { archive: ArchiveMonth }) {
  const { name } = gameBySlug[archive.game];
  return (
    <>
      <h1 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
        <GameIcon game={archive.game} className="size-7 shrink-0" />
        <span>
          {`${name} `}
          <span className="font-normal text-stone-500">· Archive</span>
        </span>
      </h1>
      {archive.month === null ? (
        <p className="text-stone-600">{`No ${name} puzzles yet.`}</p>
      ) : (
        <>
          <MonthNavigation archive={archive} month={archive.month} />
          {archive.puzzles.length === 0 ? (
            <p className="text-stone-600">No puzzles this month.</p>
          ) : (
            <PuzzleList
              game={archive.game}
              puzzles={archive.puzzles}
              today={archive.today}
              label={`${name} puzzles, ${formatMonth(archive.month)}`}
            />
          )}
          <AllMonths archive={archive} shown={archive.month} />
        </>
      )}
    </>
  );
}

/** The month shown as a heading, between links to the months either side (left out at either end). */
function MonthNavigation({ archive, month }: { archive: ArchiveMonth; month: CalendarMonth }) {
  const index = archive.months.indexOf(month);
  const older = archive.months[index - 1];
  const newer = archive.months[index + 1];
  return (
    <nav aria-label="Months" className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <span>{older && <MonthLink archive={archive} month={older} direction="Older" />}</span>
      <h2 className="text-lg font-semibold">{formatMonth(month)}</h2>
      <span className="text-right">{newer && <MonthLink archive={archive} month={newer} direction="Newer" />}</span>
    </nav>
  );
}

function MonthLink({
  archive,
  month,
  direction,
}: {
  archive: ArchiveMonth;
  month: CalendarMonth;
  direction: "Older" | "Newer";
}) {
  const label = direction === "Older" ? `← ${formatShortMonth(month)}` : `${formatShortMonth(month)} →`;
  return (
    <Link
      to={archiveMonthPath(archive, month)}
      aria-label={`${direction}: ${formatMonth(month)}`}
      className={`inline-flex min-h-11 items-center px-2 font-medium ${gameUis[archive.game].theme.text}`}
    >
      {label}
    </Link>
  );
}

/** Every month the game has had puzzles in, a row of months per year, newest year first. */
function AllMonths({ archive, shown }: { archive: ArchiveMonth; shown: CalendarMonth }) {
  const years = [...new Set(archive.months.map((month) => month.slice(0, 4)))].toReversed();
  return (
    <section aria-labelledby="all-months" className="mt-8">
      <h2 id="all-months" className="mb-2 font-semibold">
        All months
      </h2>
      <ul className="space-y-3">
        {years.map((year) => (
          <li key={year}>
            <h3 className="mb-1 text-sm text-stone-500">{year}</h3>
            <ul aria-label={year} className="grid grid-cols-6 gap-1">
              {archive.months
                .filter((month) => month.startsWith(year))
                .map((month) => (
                  <li key={month}>
                    <Link
                      to={archiveMonthPath(archive, month)}
                      aria-label={formatMonth(month)}
                      aria-current={month === shown ? "page" : undefined}
                      className={`flex min-h-11 items-center justify-center rounded-md text-sm ${
                        month === shown ? gameUis[archive.game].theme.fill : "bg-white hover:bg-stone-100"
                      }`}
                    >
                      {formatShortMonth(month)}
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

function archiveMonthPath({ game }: ArchiveMonth, month: CalendarMonth): string {
  return `/archive/${game}/${month}`;
}
