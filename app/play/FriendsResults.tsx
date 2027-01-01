import { useCallback, useState } from "react";
import { Link } from "react-router";

import type { GameSlug } from "../../games/rules";
import type { FriendPlayOf, FriendResultOf } from "../../server/friends/friends-results";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { InviteAFriend, inviteLinkPath } from "../friends/InviteAFriend";
import type { GameBundle } from "../games/game-ui";
import { fetchFriendsResults } from "./friends-results-client";
import { type Loaded, useLoadOnce } from "./load-once";
import type { FadeIn } from "./OnceYourPlayCounts";
import { ResultsPanel } from "./ResultsPanel";

type SummarizeOutcome<G extends GameSlug> = GameBundle<G>["summarizeOutcome"];

/**
 * The people the player follows and how they did on the puzzle, below How everyone did: for someone signed in, once
 * their play counts (`OnceYourPlayCounts`), asked for once. The panel shows nothing until the first answer comes, and
 * nothing at all when that answer has nothing to show, so a first ask never shows "Loading…" and then vanishes. After
 * a fresh finish it fades in with How everyone did if its answer comes within the fade's delay, and otherwise simply
 * appears (as it does with reduced motion). A failure, a 429 included, shows Try again rather than asking again by
 * itself, as every ask spends the account's Friends reads; an ask made with Try again shows "Loading…", and if it then
 * finds nothing to show, the panel goes.
 */
export function FriendsResults<G extends GameSlug>({
  game,
  date,
  fadeIn,
  summarizeOutcome,
}: {
  game: G;
  date: CalendarDate;
  fadeIn: FadeIn | undefined;
  summarizeOutcome: SummarizeOutcome<G>;
}) {
  const load = useCallback((signal: AbortSignal) => fetchFriendsResults(game, date, signal), [game, date]);
  const { loaded, tryAgain } = useLoadOnce(load);
  const [retried, setRetried] = useState(false);
  const retry = useCallback(() => {
    setRetried(true);
    tryAgain();
  }, [tryAgain]);
  const shown = panelShowing(loaded, { showLoading: retried });
  if (shown === null) return null;
  return (
    <ResultsPanel
      headingId="friends-results"
      title="Friends"
      failedText="Couldn't load how your friends did."
      fadeIn={fadeIn}
      loaded={shown}
      tryAgain={retry}
    >
      {({ friends, yourCode }) => (
        <FriendsList friends={friends} yourCode={yourCode} summarizeOutcome={summarizeOutcome} />
      )}
    </ResultsPanel>
  );
}

/**
 * What the panel shows of a load, or null for no panel: when there's nothing to show, and while an ask is on its way
 * unless `showLoading` (on Try again, when the panel is already showing the failure).
 */
function panelShowing<T>(loaded: Loaded<T | null>, { showLoading }: { showLoading: boolean }): Loaded<T> | null {
  if (loaded.status === "loading") return showLoading ? loaded : null;
  if (loaded.status === "failed") return loaded;
  return loaded.value === null ? null : { status: "loaded", value: loaded.value };
}

function FriendsList<G extends GameSlug>({
  friends,
  yourCode,
  summarizeOutcome,
}: {
  friends: FriendResultOf<G>[];
  /** Given when following nobody, for "Invite a friend". */
  yourCode: string | undefined;
  summarizeOutcome: SummarizeOutcome<G>;
}) {
  if (friends.length === 0) {
    return (
      <div className="mt-2 grid justify-items-start gap-3">
        <Link to="/friends" className="font-medium underline">
          Follow friends to see how they did
        </Link>
        {yourCode && <InviteAFriend inviteUrl={new URL(inviteLinkPath(yourCode), location.origin).href} />}
      </div>
    );
  }
  return (
    <ul aria-label="How your friends did" className="mt-2 divide-y divide-stone-200">
      {friends.map((friend) => (
        // A result too long to share the name's line goes under it, right-aligned, so the name is never cut short.
        <li key={friend.id} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-2">
          <span className="max-w-full min-w-0 truncate">{friend.name}</span>
          <span className="ml-auto text-right text-stone-700">{friendResultText(friend.play, summarizeOutcome)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A friend's result as the panel says it: the game's summary of a finished play, with "(later)" if it was finished
 * after the puzzle's day; "Playing" for one in progress; "Not played yet" for none. The server sends an outcome only
 * with `status: "finished"`, and only what the summary reads, so the game's own rules can't judge it here.
 */
function friendResultText<G extends GameSlug>(
  play: FriendPlayOf<G> | null,
  summarizeOutcome: SummarizeOutcome<G>,
): string {
  if (play === null) return "Not played yet";
  if (play.status !== "finished") return "Playing";
  return `${summarizeOutcome(play.outcome)}${play.onTheDay ? "" : " (later)"}`;
}
