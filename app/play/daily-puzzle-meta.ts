import { gameBySlug, type GameSlug } from "../../games/catalog";
import { formatShortPuzzleDate } from "../components/puzzle-date";

const SITE_NAME = "Dailies";

/** What a daily puzzle page's tags may say about it: nothing about the puzzle itself or anyone's progress. */
export interface DailyPuzzlePageSummary {
  /** Today's puzzle at `/<game>`, rather than a date's at `/<game>/<date>`. */
  isTodayPage: boolean;
  /** The puzzle's date, when the page has loaded it or its path names one. */
  date?: string;
  /** The page's own link, once the page has loaded it. */
  permalink?: string;
}

/**
 * The title, description and link preview (Open Graph and Twitter card) tags of a daily puzzle page. The title is the
 * game and the puzzle's date ("Wordsmith · 30 Dec"), never its number. A dated page unfurls with that title and the
 * game's tagline; today's page unfurls as just "Wordsmith", since its puzzle changes every day.
 */
export function dailyPuzzleMeta(game: GameSlug, page: DailyPuzzlePageSummary) {
  const { name, tagline } = gameBySlug[game];
  const title = page.date ? `${name} · ${formatShortPuzzleDate(page.date)}` : name;
  const previewTitle = page.isTodayPage ? name : title;
  const description = `${tagline} A new puzzle every day, free.`;
  return [
    { title: `${title} | ${SITE_NAME}` },
    { name: "description", content: description },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:type", content: "website" },
    { property: "og:title", content: previewTitle },
    { property: "og:description", content: description },
    ...(page.permalink ? [{ property: "og:url", content: page.permalink }] : []),
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: previewTitle },
    { name: "twitter:description", content: description },
  ];
}
