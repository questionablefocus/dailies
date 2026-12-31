import { Form, Link, useNavigation } from "react-router";

import type { Follower } from "../../server/social/social";

interface FollowersListProps {
  people: Follower[];
  page: number;
  more: boolean;
  message?: string;
  isProblem?: boolean;
}

const ROW_BUTTON =
  "min-h-11 rounded-full border border-stone-300 px-4 text-sm font-medium hover:bg-stone-100 disabled:opacity-60";

/**
 * The people who follow you, newest first, a page at a time: each with Follow back (or "Following" once you do) and
 * Remove. Nobody is told about either.
 */
export function FollowersList({ people, page, more, message, isProblem }: FollowersListProps) {
  // A second tap while a change is on its way would only find it made.
  const submitting = useNavigation().state === "submitting";
  return (
    <section className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      {message && (
        <p
          role={isProblem ? "alert" : "status"}
          className={`mb-3 text-sm ${isProblem ? "text-red-700" : "text-stone-700"}`}
        >
          {message}
        </p>
      )}
      {people.length === 0 ? (
        <p className="text-stone-600">
          {page === 1 ? "Nobody follows you yet. Share your code so friends can." : "No more followers."}
        </p>
      ) : (
        <ul aria-label="People who follow you" className="divide-y divide-stone-200">
          {people.map((person) => (
            <li key={person.publicId} className="flex min-h-11 items-center gap-2 py-1">
              <span className="min-w-0 flex-1 truncate">{person.displayName}</span>
              <Form method="post" className="flex gap-2">
                <input type="hidden" name="person" value={person.publicId} />
                <input type="hidden" name="page" value={page} />
                {person.followedBack ? (
                  <span className="inline-flex min-h-11 items-center px-2 text-sm text-stone-600">Following</span>
                ) : (
                  <button
                    type="submit"
                    name="intent"
                    value="follow-back"
                    aria-label={`Follow back ${person.displayName}`}
                    disabled={submitting}
                    className={ROW_BUTTON}
                  >
                    Follow back
                  </button>
                )}
                <button
                  type="submit"
                  name="intent"
                  value="remove"
                  aria-label={`Remove ${person.displayName}`}
                  disabled={submitting}
                  className={ROW_BUTTON}
                >
                  Remove
                </button>
              </Form>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || more) && (
        <nav aria-label="Pages of followers" className="mt-3 flex justify-between">
          {page > 1 ? (
            <Link to={`?page=${page - 1}`} className="inline-flex min-h-11 items-center underline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          {more && (
            <Link to={`?page=${page + 1}`} className="inline-flex min-h-11 items-center underline">
              Older
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
