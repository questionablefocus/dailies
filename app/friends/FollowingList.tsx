import { Form, useNavigation } from "react-router";

import type { ChangeAnswer, FollowedPerson } from "../../server/social/social";
import { CARD_CLASS, ROW_BUTTON_CLASS } from "./classes";
import { FriendsAnswer } from "./FriendsAnswer";
import { BlockForm, RowMenu } from "./RowMenu";

/**
 * The people you follow, by name, each with Unfollow (no confirmation: following again takes their code) and Block in
 * a menu.
 */
export function FollowingList({ people, answer }: { people: FollowedPerson[]; answer?: ChangeAnswer }) {
  // A second tap while an unfollow is on its way would only find them gone.
  const submitting = useNavigation().state === "submitting";
  return (
    <section className={CARD_CLASS}>
      {answer && <FriendsAnswer answer={answer} className="mb-3" />}
      {people.length === 0 ? (
        <p className="text-stone-600">You don't follow anyone yet. Add a friend by their code on Friends.</p>
      ) : (
        <ul aria-label="People you follow" className="divide-y divide-stone-200">
          {people.map((person) => (
            <li key={person.publicId} className="flex min-h-11 items-center gap-2 py-1">
              <span className="min-w-0 flex-1 truncate">{person.displayName}</span>
              <Form method="post">
                <input type="hidden" name="intent" value="unfollow" />
                <input type="hidden" name="person" value={person.publicId} />
                <button
                  type="submit"
                  aria-label={`Unfollow ${person.displayName}`}
                  disabled={submitting}
                  className={ROW_BUTTON_CLASS}
                >
                  Unfollow
                </button>
              </Form>
              <RowMenu person={person}>
                <BlockForm person={person} submitting={submitting} />
              </RowMenu>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
