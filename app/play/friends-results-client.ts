import type { GameSlug } from "../../games/catalog";
import type { FriendsResultsAnswerOf } from "../../server/api/friends";
import type { FriendResultOf } from "../../server/friends/friends-results";
import type { CalendarDate } from "../../server/shared/calendar-date";

/**
 * The people the signed-in player follows and their results for a puzzle, from
 * `GET /api/v1/games/:game/puzzles/:date/friends`, or null when there's nothing to show yet: the server doesn't have
 * the player's finished play (`403 finish_first`), or the session has ended since the page loaded (`401`, which Try
 * again couldn't mend). Throws when the results can't be loaded, a 429 included: each ask spends the account's
 * Friends reads, so nothing here asks again by itself.
 */
export async function fetchFriendsResults<G extends GameSlug>(
  game: G,
  date: CalendarDate,
  signal?: AbortSignal,
): Promise<FriendResultOf<G>[] | null> {
  const response = await fetch(`/api/v1/games/${game}/puzzles/${date}/friends`, { cache: "no-store", signal });
  if (response.status === 401) return null;
  if (response.status === 403 && (await errorOf(response)) === "finish_first") return null;
  if (!response.ok) throw new Error(`Friends' results answered ${response.status}`);
  // The API answers for the game in the URL.
  return ((await response.json()) as FriendsResultsAnswerOf<G>).friends;
}

async function errorOf(response: Response): Promise<unknown> {
  const body: unknown = await response.json().catch(() => undefined);
  return typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
}
