import { Form, Link, useNavigation } from "react-router";

import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { FollowAnswer } from "../../server/social/social";

/** What following by code answered, with the code kept in the box when there's something to fix. */
export type FollowAnswerShown = FollowAnswer & { code: string };

/** Following someone by their code, what that answered, and the way to the people you follow. */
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
          // A new answer (a follow changes the count, a problem its message) starts the box afresh.
          key={`${following}:${result?.message}`}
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
      {result && (
        <p
          id="follow-answer"
          role={result.isProblem ? "alert" : "status"}
          className={`mt-2 text-sm ${result.isProblem ? "text-red-700" : "text-stone-700"}`}
        >
          {result.message}
        </p>
      )}
      <Link to="/friends/following" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        {`Following · ${following}`}
      </Link>
    </section>
  );
}
