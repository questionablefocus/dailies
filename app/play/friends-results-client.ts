import type { GameSlug } from "../../games/catalog";
import type { FriendsResultsAnswerOf } from "../../server/api/friends";
import type { CalendarDate } from "../../server/shared/calendar-date";

/** Friends' results, or "not-yet" while the server doesn't have the player's finished play (`403 finish_first`). */
export type FriendsResultsReply<G extends GameSlug> = { answer: FriendsResultsAnswerOf<G> } | "not-yet";

/**
 * The people the signed-in player follows and their results for a puzzle, from
 * `GET /api/v1/games/:game/puzzles/:date/friends`. Throws when they can't be loaded, a 429 included: each ask spends
 * the account's Friends reads, so nothing here asks again by itself.
 */
export async function fetchFriendsResults<G extends GameSlug>(
  game: G,
  date: CalendarDate,
  signal?: AbortSignal,
): Promise<FriendsResultsReply<G>> {
  const response = await fetch(`/api/v1/games/${game}/puzzles/${date}/friends`, { cache: "no-store", signal });
  if (response.status === 403 && (await errorOf(response)) === "finish_first") return "not-yet";
  if (!response.ok) throw new Error(`Friends' results answered ${response.status}`);
  // The API answers for the game in the URL.
  return { answer: (await response.json()) as FriendsResultsAnswerOf<G> };
}

async function errorOf(response: Response): Promise<unknown> {
  const body: unknown = await response.json().catch(() => undefined);
  return typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
}
