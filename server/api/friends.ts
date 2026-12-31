import { gameRules, type GameSlug, type OutcomeOf } from "../../games/rules";
import { friendsResults, type FriendResultOf } from "../friends/friends-results";
import type { Services } from "../services";
import { json, type PlayerRequest, respondToPlayer } from "./player-request";
import { openPuzzleForApi, type PuzzleParams } from "./puzzles";
import { type AccountLimits, tooManyRequests, waitBeforeAllowed } from "./rate-limits";
import { isAskedForByAnotherSite } from "./same-origin";

/** What `GET /api/v1/games/:game/puzzles/:date/friends` answers. */
export interface FriendsResultsAnswerOf<G extends GameSlug> {
  friends: FriendResultOf<G>[];
}

/**
 * `GET /api/v1/games/:game/puzzles/:date/friends`: the people the signed-in account follows and their results for a
 * puzzle it may open, once its own play of the puzzle counts toward the streak (`403 finish_first` until then, so
 * nobody sees a friend's result before finishing). It counts against the Friends reads limits, as a Friends page
 * load does, before anything is read.
 */
export async function getFriendsResults(
  playerRequest: PlayerRequest,
  params: PuzzleParams,
  services: Services,
  limits: AccountLimits,
  now: Date,
): Promise<Response> {
  const { request, accountId } = playerRequest;
  const wait = await waitBeforeAllowed(request, limits, accountId, {
    countAddress: !isAskedForByAnotherSite(request),
  });
  if (wait !== undefined) return tooManyRequests(wait);
  if (accountId === undefined) return json({ error: "sign_in_required" }, 401);

  return respondToPlayer(playerRequest, services, now, async (player) => {
    const opened = await openPuzzleForApi(params, player.playerId, player.today, services);
    if ("refusal" in opened) return opened.refusal;

    const { puzzle } = opened;
    const ownPlay = await services.plays.findSummary(player.playerId, puzzle);
    if (!ownPlay || !countsTowardStreak(puzzle.game, ownPlay.outcome)) return json({ error: "finish_first" }, 403);

    const answer: FriendsResultsAnswerOf<GameSlug> = { friends: await friendsResults(services, accountId, puzzle) };
    return json(answer);
  });
}

function countsTowardStreak<G extends GameSlug>(game: G, outcome: OutcomeOf<G>): boolean {
  return gameRules[game].countsTowardStreak(outcome);
}
