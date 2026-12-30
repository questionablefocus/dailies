import { gameBySlug, type GameSlug } from "../../games/catalog";
import { isCalendarDate } from "../../server/shared/calendar-date";

const SITE_NAME = "Dailies";

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A puzzle's calendar date (`YYYY-MM-DD`) as "30 Dec". */
export function formatShortPuzzleDate(date: string): string {
  return SHORT_DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

/** The `<title>` of a daily puzzle page, for example "Wordsmith #3 | Dailies". */
function dailyPuzzleTitle(game: GameSlug, page: { number: number } | undefined): string {
  const { name } = gameBySlug[game];
  return `${page ? `${name} #${page.number}` : name} | ${SITE_NAME}`;
}

/**
 * The title, description and link preview (Open Graph and Twitter card) tags of a daily puzzle page, so a shared link
 * unfurls as "Wordsmith · 30 Dec" with the game's tagline. Only the game and date go in, never the puzzle or anyone's
 * progress. `page` is undefined when the puzzle can't be shown (locked or not out yet), which still unfurls by the date
 * in the path; its link is only known once the page loads.
 */
export function dailyPuzzleMeta(
  game: GameSlug,
  page: { number: number; date: string; puzzleUrl: string } | undefined,
  dateInPath: string | undefined,
) {
  const { name, tagline } = gameBySlug[game];
  const date = page?.date ?? (isCalendarDate(dateInPath) ? dateInPath : undefined);
  const previewTitle = date ? `${name} · ${formatShortPuzzleDate(date)}` : name;
  const description = `${tagline} A new puzzle every day, free.`;
  return [
    { title: dailyPuzzleTitle(game, page) },
    { name: "description", content: description },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:type", content: "website" },
    { property: "og:title", content: previewTitle },
    { property: "og:description", content: description },
    ...(page ? [{ property: "og:url", content: page.puzzleUrl }] : []),
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: previewTitle },
    { name: "twitter:description", content: description },
  ];
}
