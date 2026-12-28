import { isRouteErrorResponse, Link } from "react-router";

import type { PuzzleRefusal } from "../../server/open-puzzle";

/** What a puzzle page's loader throws when the player can't open the puzzle. */
export interface PuzzleUnavailableReason {
  reason: PuzzleRefusal;
  /** True on the game's page for today's puzzle, false for a puzzle picked by date. */
  isToday: boolean;
}

export const UNAVAILABLE_STATUS: Record<PuzzleRefusal, number> = {
  unknown_game: 404,
  invalid_date: 404,
  not_available: 404,
  locked: 403,
};

/** Friendly page for a puzzle that is locked in the archive, not out yet, or doesn't exist. */
export function PuzzleUnavailable({
  error,
  gameName,
  gamePath,
}: {
  error: unknown;
  gameName: string;
  gamePath: string;
}) {
  const unavailable = isRouteErrorResponse(error) ? (error.data as Partial<PuzzleUnavailableReason>) : undefined;
  const { title, message } = explain(unavailable, gameName);
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-stone-700">{message}</p>
      <div className="mt-6 flex gap-6">
        {!unavailable?.isToday && (
          <Link to={gamePath} className="underline">
            Today's {gameName}
          </Link>
        )}
        <Link to="/" className="underline">
          All games
        </Link>
      </div>
    </>
  );
}

function explain(
  unavailable: Partial<PuzzleUnavailableReason> | undefined,
  gameName: string,
): { title: string; message: string } {
  switch (unavailable?.reason) {
    case "locked":
      return {
        title: "Archive coming soon",
        message: "The latest 7 days of puzzles are free to play. Older puzzles will be in the archive, coming soon.",
      };
    case "not_available":
      return unavailable.isToday
        ? { title: `Today's ${gameName} isn't out yet`, message: "Check back soon for today's puzzle." }
        : { title: "This puzzle isn't out yet", message: "Come back on the day to play it." };
    default:
      return { title: "Puzzle not found", message: "There's no puzzle at this address." };
  }
}
