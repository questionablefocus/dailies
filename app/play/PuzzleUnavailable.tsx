import { type ErrorResponse, isRouteErrorResponse, Link } from "react-router";

import { findGame, type GameSlug } from "../../games/catalog";
import type { PuzzleRefusal } from "../../server/open-puzzle";

/** What a daily puzzle page's loader throws when the player can't open the puzzle. */
export interface UnavailablePuzzle {
  unavailable: PuzzleRefusal;
  /** True when the puzzle is the player's today's. */
  isToday: boolean;
}

export function isPuzzleUnavailable(error: unknown): error is ErrorResponse & { data: UnavailablePuzzle } {
  return (
    isRouteErrorResponse(error) && typeof error.data === "object" && error.data !== null && "unavailable" in error.data
  );
}

/**
 * Friendly page for a puzzle that is locked in the archive or not out yet. Anything else (a missing page, a broken
 * puzzle, a bug) is rethrown to the site's error page.
 */
export function PuzzleUnavailable({ error, game }: { error: unknown; game: GameSlug }) {
  if (!isPuzzleUnavailable(error)) throw error;
  const { name } = findGame(game)!;
  const { unavailable, isToday } = error.data;
  const { title, message } = explain(unavailable, isToday, name);

  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-stone-700">{message}</p>
      <div className="mt-6 flex gap-6">
        {!isToday && (
          <Link to={`/${game}`} className="underline">
            {`Today's ${name}`}
          </Link>
        )}
        <Link to="/" className="underline">
          All games
        </Link>
      </div>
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
