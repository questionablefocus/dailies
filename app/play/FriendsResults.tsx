import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { GameButton } from "~/components/GameButton";

import type { GameSlug } from "../../games/rules";
import type { FriendsOutcomeOf } from "../../games/summaries";
import type { FriendsResultsAnswerOf } from "../../server/api/friends";
import type { FriendPlayOf } from "../../server/friends/friends-results";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { fetchFriendsResults } from "./friends-results-client";
import { useDelayedReveal } from "./HowEveryoneDid";

type SummarizeOutcome<G extends GameSlug> = (outcome: FriendsOutcomeOf<G>) => string;

interface FriendsResultsProps<G extends GameSlug> {
  game: G;
  date: CalendarDate;
  /** True once the player's play, as the server has confirmed it, counts toward the streak, so the server shows friends'. */
  confirmedPlayCounts: boolean;
  signedIn: boolean;
  summarizeOutcome: SummarizeOutcome<G>;
}

/**
 * The people the player follows and how they did on the puzzle, below How everyone did: only for someone signed in,
 * and asked for once, when the server has confirmed the player's own play counts (it refuses friends' results before).
 */
export function FriendsResults<G extends GameSlug>({
  game,
  date,
  confirmedPlayCounts,
  signedIn,
  summarizeOutcome,
}: FriendsResultsProps<G>) {
  const delayReveal = useDelayedReveal(game, date, confirmedPlayCounts);
  if (!signedIn || !confirmedPlayCounts) return null;
  return (
    <FriendsResultsPanel
      key={`${game}:${date}`}
      game={game}
      date={date}
      delayReveal={delayReveal}
      summarizeOutcome={summarizeOutcome}
    />
  );
}

type LoadedResults<G extends GameSlug> =
  | { status: "loading" }
  | { status: "loaded"; answer: FriendsResultsAnswerOf<G> }
  | { status: "not-yet" }
  | { status: "failed" };

/**
 * Friends' results for a puzzle, asked for once. A refusal (over the reads limit, or any other) is shown with Try again
 * rather than asked again by itself, as every ask spends the account's Friends reads; `finish_first` means the server
 * doesn't have the finished play yet, so nothing is shown.
 */
function useFriendsResults<G extends GameSlug>(game: G, date: CalendarDate) {
  const [loaded, setLoaded] = useState<LoadedResults<G>>({ status: "loading" });
  const inFlight = useRef<AbortController>(undefined);

  const load = useCallback(() => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    fetchFriendsResults(game, date, controller.signal).then(
      (reply) => {
        if (controller.signal.aborted) return;
        setLoaded(reply === "not-yet" ? { status: "not-yet" } : { status: "loaded", answer: reply.answer });
      },
      () => {
        if (!controller.signal.aborted) setLoaded({ status: "failed" });
      },
    );
  }, [game, date]);

  useEffect(() => {
    load();
    return () => {
      inFlight.current?.abort();
      inFlight.current = undefined;
    };
  }, [load]);

  const tryAgain = useCallback(() => {
    setLoaded({ status: "loading" });
    load();
  }, [load]);

  return { loaded, tryAgain };
}

function FriendsResultsPanel<G extends GameSlug>({
  game,
  date,
  delayReveal,
  summarizeOutcome,
}: {
  game: G;
  date: CalendarDate;
  delayReveal: boolean;
  summarizeOutcome: SummarizeOutcome<G>;
}) {
  const { loaded, tryAgain } = useFriendsResults(game, date);
  if (loaded.status === "not-yet") return null;

  return (
    <section
      aria-labelledby="friends-results"
      className={`mt-6 rounded-lg border border-stone-200 bg-white p-4${delayReveal ? " motion-safe:animate-results-in" : ""}`}
    >
      <h2 id="friends-results" className="text-lg font-semibold">
        Friends
      </h2>
      {loaded.status === "loading" && <p className="mt-2 text-stone-600">Loading…</p>}
      {loaded.status === "failed" && (
        <div role="alert" className="mt-2 flex items-center gap-3 text-stone-700">
          <p>Couldn't load how your friends did.</p>
          <GameButton onClick={tryAgain} className="rounded-full border-2 border-stone-300 px-4 py-1 font-medium">
            Try again
          </GameButton>
        </div>
      )}
      {loaded.status === "loaded" && (
        <FriendsList friends={loaded.answer.friends} summarizeOutcome={summarizeOutcome} />
      )}
    </section>
  );
}

function FriendsList<G extends GameSlug>({
  friends,
  summarizeOutcome,
}: FriendsResultsAnswerOf<G> & { summarizeOutcome: SummarizeOutcome<G> }) {
  if (friends.length === 0) {
    return (
      <p className="mt-2">
        <Link to="/friends" className="font-medium underline">
          Follow friends to see how they did
        </Link>
      </p>
    );
  }
  return (
    <ul aria-label="How your friends did" className="mt-2 divide-y divide-stone-200">
      {friends.map((friend) => (
        <li key={friend.id} className="flex min-h-11 items-center gap-3 py-1">
          <span className="min-w-0 flex-1 truncate">{friend.name}</span>
          <span className="shrink-0 text-right text-stone-700">{resultOf(friend.play, summarizeOutcome)}</span>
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
function resultOf<G extends GameSlug>(play: FriendPlayOf<G> | null, summarizeOutcome: SummarizeOutcome<G>): string {
  if (play === null) return "Not played yet";
  if (play.status !== "finished") return "Playing";
  return `${summarizeOutcome(play.outcome)}${play.onTheDay ? "" : " (later)"}`;
}
