import { Form, Link, useNavigation } from "react-router";

import type { ChangeAnswer, Follower } from "../../server/social/social";
import { CARD_CLASS, ROW_BUTTON_CLASS } from "./classes";
import { FriendsAnswer } from "./FriendsAnswer";
import { BlockForm, RowMenu } from "./RowMenu";

interface FollowersListProps {
  people: Follower[];
  page: number;
  more: boolean;
  answer?: ChangeAnswer;
}

/**
 * The people who follow you, newest first, a page at a time: each with Follow back (or "Following" once you do), and
 * Remove and Block in a menu. Nobody is told about any of them.
 */
export function FollowersList({ people, page, more, answer }: FollowersListProps) {
  // A second tap while a change is on its way would only find it made.
  const submitting = useNavigation().state === "submitting";
  return (
    <section className={CARD_CLASS}>
      {answer && <FriendsAnswer answer={answer} className="mb-3" />}
      {people.length === 0 ? (
        <p className="text-stone-600">
          {page === 1 ? "Nobody follows you yet. Share your code so friends can." : "No more followers."}
        </p>
      ) : (
        <ul aria-label="People who follow you" className="divide-y divide-stone-200">
          {people.map((person) => (
            <FollowerRow key={person.publicId} person={person} submitting={submitting} />
          ))}
        </ul>
      )}
      <FollowersPager page={page} more={more} pastTheEnd={page > 1 && people.length === 0} />
    </section>
  );
}

/**
 * One follower, with Follow back (or "Following"), and Remove and Block in a menu; the forms post to this page,
 * keeping its `?page`.
 */
function FollowerRow({ person, submitting }: { person: Follower; submitting: boolean }) {
  return (
    <li className="flex min-h-11 items-center gap-2 py-1">
      <span className="min-w-0 flex-1 truncate">{person.displayName}</span>
      {person.followedBack ? (
        <span className="inline-flex min-h-11 items-center px-2 text-sm text-stone-600">Following</span>
      ) : (
        <Form method="post">
          <input type="hidden" name="intent" value="follow-back" />
          <input type="hidden" name="person" value={person.publicId} />
          <button
            type="submit"
            aria-label={`Follow back ${person.displayName}`}
            disabled={submitting}
            className={ROW_BUTTON_CLASS}
          >
            Follow back
          </button>
        </Form>
      )}
      <RowMenu person={person}>
        <Form method="post">
          <input type="hidden" name="intent" value="remove" />
          <input type="hidden" name="person" value={person.publicId} />
          <button
            type="submit"
            aria-label={`Remove ${person.displayName}`}
            disabled={submitting}
            className={ROW_BUTTON_CLASS}
          >
            Remove
          </button>
        </Form>
        <BlockForm person={person} submitting={submitting} />
      </RowMenu>
    </li>
  );
}

/** Links to the pages either side, or to the first page from a page past the end (a stale or edited link). */
function FollowersPager({ page, more, pastTheEnd }: { page: number; more: boolean; pastTheEnd: boolean }) {
  if (pastTheEnd)
    return (
      <nav aria-label="Pages of followers" className="mt-3">
        {pageLink(1, "First page")}
      </nav>
    );
  if (page === 1 && !more) return null;
  return (
    <nav aria-label="Pages of followers" className="mt-3 flex justify-between gap-4">
      {page > 1 ? pageLink(page - 1, "Newer") : <span aria-hidden="true" />}
      {more && pageLink(page + 1, "Older")}
    </nav>
  );
}

function pageLink(to: number, label: string) {
  return (
    <Link to={`?page=${to}`} className="inline-flex min-h-11 items-center underline">
      {label}
    </Link>
  );
}
