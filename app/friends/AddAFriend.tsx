import { useEffect, useRef } from "react";
import { Form, useNavigation } from "react-router";

import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { ChangeAnswer } from "../../server/social/social";
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from "./classes";
import { FriendsAnswer } from "./FriendsAnswer";
import { InviteAFriend } from "./InviteAFriend";

/**
 * What following by code answered, with the code kept in the box when there's something to fix, and an ID of its own,
 * so each answer starts the box afresh even when it says the same as the one before.
 */
export type FollowAnswerShown = ChangeAnswer & { code: string; id: string };

/** What leads the page for someone who follows nobody yet: following by code, and inviting a friend. */
export function AddFriendsCard({ friendCode, result }: { friendCode: string; result?: FollowAnswerShown }) {
  return (
    <section aria-labelledby="add-a-friend" className={CARD_CLASS}>
      <h2 id="add-a-friend" className="text-lg font-semibold">
        Add friends to see how you compare
      </h2>
      <FollowByCode result={result} />
      <div className="mt-4">
        <InviteAFriend friendCode={friendCode} />
      </div>
    </section>
  );
}

/** Following someone else by their code: one row under the board. */
export function AddAFriend({ result }: { result?: FollowAnswerShown }) {
  return (
    <section aria-labelledby="add-a-friend">
      <h2 id="add-a-friend" className="font-semibold">
        Add a friend
      </h2>
      <FollowByCode result={result} />
    </section>
  );
}

/**
 * The code box, Follow, and what following answered. Shown afresh with an answer, as the first follow swaps the page's
 * layout around it (or the page loaded from the form), it moves focus to the answer, so it's said and focus isn't lost.
 */
function FollowByCode({ result }: { result?: FollowAnswerShown }) {
  const submitting = useNavigation().state === "submitting";
  const shownWithAnAnswer = useRef(result !== undefined);
  useEffect(() => {
    if (shownWithAnAnswer.current) document.getElementById(FOLLOW_ANSWER_ID)?.focus();
  }, []);
  return (
    <>
      <Form method="post" className="mt-2 flex gap-2">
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
          aria-describedby={result ? FOLLOW_ANSWER_ID : undefined}
          className="min-h-11 w-40 min-w-0 rounded-md border border-stone-300 bg-white px-3 font-mono text-base uppercase focus-visible:outline-2 focus-visible:outline-stone-700"
        />
        <button type="submit" disabled={submitting} className={PRIMARY_BUTTON_CLASS}>
          Follow
        </button>
      </Form>
      {result && <FriendsAnswer answer={result} id={FOLLOW_ANSWER_ID} focusable className="mt-2" />}
    </>
  );
}

const FOLLOW_ANSWER_ID = "follow-answer";
