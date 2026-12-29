import { data } from "react-router";

import { todayInThisBrowser } from "../dates/today-in-this-browser";
import type { UnavailablePuzzle } from "./PuzzleUnavailable";

export interface ClientLoaderArgs<PageData> {
  params: { date?: string };
  serverLoader: () => Promise<PageData>;
}

/**
 * A daily puzzle page's loader in the browser (after the first page load): the server's, except that failing to
 * reach the server (offline, or the connection dropped, which fetch reports as a TypeError) is an "unreachable"
 * puzzle, so the page can offer to try again. Any other error goes on to the site's error page.
 */
export async function loadDailyPuzzleInBrowser<PageData>({
  params,
  serverLoader,
}: ClientLoaderArgs<PageData>): Promise<PageData> {
  try {
    return await serverLoader();
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    // Keep the original error debuggable in development, in case it was a bug rather than the network.
    if (import.meta.env.DEV) console.error(error);
    const isToday = params.date === undefined || params.date === todayInThisBrowser();
    const unreachable: UnavailablePuzzle = { unavailable: "unreachable", isToday };
    throw data(unreachable, { status: 503 });
  }
}
