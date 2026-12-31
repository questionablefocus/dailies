import type { GameSlug, OutcomeOf } from "../../games/rules";
import { accountPlayerId } from "../players/players";
import type { PlaySummaryOf } from "../plays/plays";
import type { Services } from "../services";
import type { FollowedAccount } from "../social/social";

/**
 * A friend's play of a puzzle as friends' results show it: its outcome only once finished, so a play in progress
 * gives nothing of the puzzle away. `onTheDay` is false for a play finished after the puzzle's day.
 */
export type FriendPlayOf<G extends GameSlug> =
  | { status: "finished"; onTheDay: boolean; outcome: OutcomeOf<G> }
  | { status: "in_progress"; onTheDay: boolean };

/** Someone the player follows, by their public ID and name, and their play of the puzzle, if any. */
export interface FriendResultOf<G extends GameSlug> {
  id: string;
  name: string;
  play: FriendPlayOf<G> | null;
}

const ORDER_OF_PLAYS = { finished: 0, in_progress: 1, none: 2 } as const;

/**
 * The people an account follows and their plays of one puzzle: finished first, then in progress, then none, by
 * name within each. Two reads whatever the number of people: the follows with their profiles, then their plays.
 */
export async function friendsResults<G extends GameSlug>(
  services: Services,
  accountId: string,
  puzzle: { id: string; game: G },
): Promise<FriendResultOf<G>[]> {
  const followed = await services.social.followedAccounts(accountId);
  const plays = await services.plays.listForPuzzleByPlayers(
    puzzle,
    followed.map((person) => accountPlayerId(person.accountId)),
  );
  return followed
    .map((person) => resultOf(person, plays.get(accountPlayerId(person.accountId))))
    .toSorted((a, b) => orderOf(a) - orderOf(b) || a.name.localeCompare(b.name));
}

function resultOf<G extends GameSlug>(
  { publicId, displayName }: FollowedAccount,
  play: PlaySummaryOf<G> | undefined,
): FriendResultOf<G> {
  return { id: publicId, name: displayName, play: play === undefined ? null : friendPlayOf(play) };
}

function friendPlayOf<G extends GameSlug>({ status, onTheDay, outcome }: PlaySummaryOf<G>): FriendPlayOf<G> {
  return status === "finished" ? { status, onTheDay, outcome } : { status, onTheDay };
}

function orderOf(result: FriendResultOf<GameSlug>): number {
  return ORDER_OF_PLAYS[result.play?.status ?? "none"];
}
