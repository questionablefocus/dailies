import { Form, Link, useNavigation } from "react-router";

import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { FollowAnswer } from "../../server/social/social";
import { FriendsAnswer } from "./FriendsAnswer";

/**
 * What following by code answered, with the code kept in the box when there's something to fix, and an ID of its own,
 * so each answer starts the box afresh even when it says the same as the one before.
 */
export type FollowAnswerShown = FollowAnswer & { code: string; id: string };

/** Following someone by their code, what that answered, and the ways to the people you follow and who follow you. */
export function AddAFriend({ following, result }: { following: number; result?: FollowAnswerShown }) {
  const submitting = useNavigation().state === "submitting";
  return (
    <section aria-labelledby="add-a-friend" className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <h2 id="add-a-friend" className="font-semibold">
        Add a friend
      </h2>
      <Form method="post" className="mt-3 flex flex-wrap gap-2">
        <input type="hidden" name="intent" value="follow" />
        <label htmlFor="friend-code" className="sr-only">
          Your friend's code
        </label>
        <input
          key={result?.id}
          id="friend-code"
          name="code"
          defaultValue={result?.code}
          placeholder="Their code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={MOST_TYPED_CODE_LENGTH}
          aria-describedby={result ? "follow-answer" : undefined}
          className="min-h-11 w-40 rounded-md border border-stone-300 px-3 font-mono text-base uppercase focus-visible:outline-2 focus-visible:outline-stone-700"
        />
        <button
          type="submit"
          disabled={submitting}
          className="min-h-11 rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
        >
          Follow
        </button>
      </Form>
      {result && <FriendsAnswer answer={result} id="follow-answer" className="mt-2" />}
      <nav aria-label="Your friends" className="mt-4 flex flex-wrap gap-x-6">
        <Link to="/friends/following" className="inline-flex min-h-11 items-center font-medium underline">
          {`Following · ${following}`}
        </Link>
        <Link to="/friends/followers" className="inline-flex min-h-11 items-center font-medium underline">
          Followers
        </Link>
        <Link to="/friends/settings" className="inline-flex min-h-11 items-center font-medium underline">
          Settings
        </Link>
      </nav>
    </section>
  );
}
