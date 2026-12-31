import type { GameSlug } from "../../games/rules";
import { type FriendResultOf, friendsResultsFor } from "../friends/friends-results";
import type { Services } from "../services";
import { json, type PlayerRequest, respondToPlayer } from "./player-request";
import { openPuzzleForApi, type PuzzleParams } from "./puzzles";
import { type AccountLimits, withinFriendsReadLimits } from "./rate-limits";

/** What `GET /api/v1/games/:game/puzzles/:date/friends` answers. */
export interface FriendsResultsAnswerOf<G extends GameSlug> {
  friends: FriendResultOf<G>[];
}

/**
 * `GET /api/v1/games/:game/puzzles/:date/friends`: the people the signed-in account follows and their results for a
 * puzzle it may open, as the Friends read model gives them (`403 finish_first` until the account's own play is done).
 * It counts against the Friends reads limits, as a Friends page load does, before anything is read.
 */
export function getFriendsResults(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  limits: AccountLimits,
  now: Date,
): Promise<Response> {
  const { request, accountId } = playerRequest;
  return withinFriendsReadLimits(request, limits, accountId, async () => {
    if (accountId === undefined) return json({ error: "sign_in_required" }, 401);

    return respondToPlayer(playerRequest, services, now, async (player) => {
      const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
      if ("refusal" in opened) return opened.refusal;

      const results = await friendsResultsFor(services, accountId, opened.puzzle);
      if ("refusal" in results) return json({ error: results.refusal }, 403);
      const answer: FriendsResultsAnswerOf<GameSlug> = results;
      return json(answer);
    });
  });
}
