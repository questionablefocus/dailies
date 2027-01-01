import { gameRules, type GameSlug } from "../../games/rules";
import { type FriendsOutcomeOf, gameSummaries } from "../../games/summaries";
import { accountPlayerId } from "../players/players";
import type { PlaySummaryOf } from "../plays/plays";
import type { Services } from "../services";
import type { FollowedPerson } from "../social/social";

/**
 * A friend's play of a puzzle as friends' results show it: once finished, only what the game's summary reads of its
 * outcome, and while in progress nothing of it, so a play gives nothing of the puzzle away. `onTheDay` is false for a
 * play finished after the puzzle's day.
 */
export type FriendPlayOf<G extends GameSlug> =
  | { status: "finished"; onTheDay: boolean; outcome: FriendsOutcomeOf<G> }
  | { status: "in_progress"; onTheDay: boolean };

/** Someone the player follows, by their public ID and name, and their play of the puzzle, if any. */
export interface FriendResultOf<G extends GameSlug> {
  id: string;
  name: string;
  play: FriendPlayOf<G> | null;
}

/**
 * What an account may see of friends' results for a puzzle: them, or nothing until its own play is done. Following
 * nobody, it gets its own friend code instead, for the panel's "Invite a friend".
 */
export type FriendsResultsOf<G extends GameSlug> =
  | { friends: FriendResultOf<G>[] }
  | { friends: []; yourCode: string }
  | { refusal: "finish_first" };

const ORDER_OF_PLAYS = { finished: 0, in_progress: 1, none: 2 } as const;

/**
 * The people an account follows and their plays of one puzzle, once the account's own play of it is done (PLAN.md
 * §1.9's spoiler rule): finished first, then in progress, then none, by name within each. Reads the account's play,
 * then the follows with their profiles, then their plays in one query (or, when it follows nobody, its own profile
 * for its code).
 */
export async function friendsResultsFor<G extends GameSlug>(
  services: Pick<Services, "social" | "plays">,
  accountId: string,
  puzzle: { id: string; game: G },
): Promise<FriendsResultsOf<G>> {
  const ownPlay = await services.plays.findSummary(accountPlayerId(accountId), puzzle);
  if (!ownPlay || !isDone(puzzle.game, ownPlay)) return { refusal: "finish_first" };

  const followed = (await services.social.followedAccounts(accountId)).map(({ accountId: friend, person }) => ({
    person,
    playerId: accountPlayerId(friend),
  }));
  if (followed.length === 0) {
    const profile = await services.social.profileOf(accountId);
    return profile ? { friends: [], yourCode: profile.friendCode } : { friends: [] };
  }

  const plays = await services.plays.listForPuzzleByPlayers(
    puzzle,
    followed.map(({ playerId }) => playerId),
  );
  const friends = followed
    .map(({ person, playerId }) => resultOf(puzzle.game, person, plays.get(playerId)))
    .toSorted((a, b) => orderOf(a) - orderOf(b) || a.name.localeCompare(b.name));
  return { friends };
}

/**
 * Whether the account's own play is done enough to see its friends': it counts toward the streak, or it's finished.
 * Every game finishes a play exactly when it counts today; taking either means a game whose finished play doesn't
 * count (a loss that ends the play) never locks a player out of a puzzle they can't play any more.
 */
function isDone<G extends GameSlug>(game: G, play: PlaySummaryOf<G>): boolean {
  return play.status === "finished" || gameRules[game].countsTowardStreak(play.outcome);
}

function resultOf<G extends GameSlug>(
  game: G,
  { publicId, displayName }: FollowedPerson,
  play: PlaySummaryOf<G> | undefined,
): FriendResultOf<G> {
  return { id: publicId, name: displayName, play: play === undefined ? null : friendPlayOf(game, play) };
}

function friendPlayOf<G extends GameSlug>(game: G, { status, onTheDay, outcome }: PlaySummaryOf<G>): FriendPlayOf<G> {
  if (status !== "finished") return { status, onTheDay };
  return { status, onTheDay, outcome: gameSummaries[game].outcomeForFriends(outcome) };
}

function orderOf(result: FriendResultOf<GameSlug>): number {
  return ORDER_OF_PLAYS[result.play?.status ?? "none"];
}
