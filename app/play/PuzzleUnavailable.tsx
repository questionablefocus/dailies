import { type ErrorResponse, isRouteErrorResponse, Link, useRevalidator } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { PuzzleRefusal } from "../../server/open-puzzle";

/** Why a puzzle can't be shown: the server refused it, or the browser couldn't reach the server. */
export type UnavailableReason = PuzzleRefusal | "unreachable";

/** What a daily puzzle page's loaders throw when the puzzle can't be shown. */
export interface UnavailablePuzzle {
  unavailable: UnavailableReason;
  /** True when the puzzle is the player's today's. */
  isToday: boolean;
}

export function isPuzzleUnavailable(error: unknown): error is ErrorResponse & { data: UnavailablePuzzle } {
  return (
    isRouteErrorResponse(error) && typeof error.data === "object" && error.data !== null && "unavailable" in error.data
  );
}

/**
 * Friendly page for a puzzle that is locked in the archive or not out yet, or that couldn't be loaded (with a Try
 * again button). Anything else (a missing page, a broken puzzle, a bug) is rethrown to the site's error page.
 */
export function PuzzleUnavailable({ error, game }: { error: unknown; game: GameSlug }) {
  if (!isPuzzleUnavailable(error)) throw error;
  const { name } = gameBySlug[game];
  const { unavailable, isToday } = error.data;
  if (unavailable === "unreachable") return <CouldNotLoad />;
  const { title, message } = explain(unavailable, isToday, name);

  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-stone-700">{message}</p>
      <div className="mt-6 flex flex-wrap items-center gap-6">
        {!isToday && (
          <Link
            to={`/${game}`}
            className="rounded-full bg-stone-900 px-5 py-2 font-medium text-white hover:bg-stone-700"
          >
            {`Play today's ${name}`}
          </Link>
        )}
        <Link to="/" className="underline">
          All games
        </Link>
      </div>
    </>
  );
}

function CouldNotLoad() {
  const { revalidate, state } = useRevalidator();
  return (
    <>
      <h1 className="text-2xl font-semibold">Couldn't load the puzzle</h1>
      <p className="mt-2 text-stone-700">Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => void revalidate()}
        disabled={state === "loading"}
        className="mt-6 rounded-full border-2 border-teal-700 bg-teal-700 px-5 py-2 font-medium text-white"
      >
        Try again
      </button>
    </>
  );
}

function explain(unavailable: PuzzleRefusal, isToday: boolean, gameName: string): { title: string; message: string } {
  if (unavailable === "locked") {
    return {
      title: "Archive coming soon",
      message: "The latest 7 days of puzzles are free to play. Older puzzles will be in the archive, coming soon.",
    };
  }
  return isToday
    ? { title: `Today's ${gameName} isn't out yet`, message: "Check back soon for today's puzzle." }
    : { title: "This puzzle isn't out yet", message: "Come back on the day to play it." };
}
