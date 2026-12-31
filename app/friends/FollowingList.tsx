import { Form, useNavigation } from "react-router";

import type { FollowedPerson } from "../../server/social/social";

/** The people you follow, by name, each with Unfollow (no confirmation: following again takes their code). */
export function FollowingList({ people, message }: { people: FollowedPerson[]; message?: string }) {
  // A second tap while an unfollow is on its way would only find them gone.
  const submitting = useNavigation().state === "submitting";
  return (
    <section className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      {message && <output className="mb-3 block text-sm text-stone-700">{message}</output>}
      {people.length === 0 ? (
        <p className="text-stone-600">You don't follow anyone yet. Add a friend by their code on Friends.</p>
      ) : (
        <ul aria-label="People you follow" className="divide-y divide-stone-200">
          {people.map((person) => (
            <li key={person.publicId} className="flex min-h-11 items-center gap-3 py-1">
              <span className="min-w-0 flex-1 truncate">{person.displayName}</span>
              <Form method="post">
                <input type="hidden" name="intent" value="unfollow" />
                <input type="hidden" name="person" value={person.publicId} />
                <button
                  type="submit"
                  aria-label={`Unfollow ${person.displayName}`}
                  disabled={submitting}
                  className="min-h-11 rounded-full border border-stone-300 px-4 text-sm font-medium hover:bg-stone-100 disabled:opacity-60"
                >
                  Unfollow
                </button>
              </Form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
