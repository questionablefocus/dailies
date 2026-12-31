import { Form, Link, useNavigation } from "react-router";

import { MOST_NAME_CHARACTERS, MOST_TYPED_NAME_LENGTH } from "../../server/social/display-name";
import type { FollowAnswer } from "../../server/social/social";
import { FriendsAnswer } from "./FriendsAnswer";

const CARD = "rounded-lg border border-stone-200 bg-white p-4 shadow-sm";
const BUTTON = "min-h-11 rounded-full border border-stone-300 px-5 font-medium hover:bg-stone-100 disabled:opacity-60";

interface FriendsSettingsProps {
  displayName: string;
  friendCode: string;
  confirmLeave: boolean;
  answer?: FollowAnswer;
}

/** Your name, your code with New code, and Leave Friends (asked twice: its first press shows what leaving does). */
export function FriendsSettings({ displayName, friendCode, confirmLeave, answer }: FriendsSettingsProps) {
  const submitting = useNavigation().state === "submitting";
  return (
    <div className="grid gap-4">
      {answer && <FriendsAnswer answer={answer} />}
      <Form method="post" className={CARD}>
        <input type="hidden" name="intent" value="rename" />
        <label htmlFor="display-name" className="block font-semibold">
          The name your friends see
        </label>
        <p className="mt-1 text-sm text-stone-600">{`Up to ${MOST_NAME_CHARACTERS} characters.`}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            key={`${displayName}:${answer?.message}`}
            id="display-name"
            name="name"
            defaultValue={displayName}
            maxLength={MOST_TYPED_NAME_LENGTH}
            className="min-h-11 min-w-0 flex-1 rounded-md border border-stone-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-stone-700"
          />
          <button type="submit" disabled={submitting} className={BUTTON}>
            Save name
          </button>
        </div>
      </Form>
      <Form method="post" className={CARD}>
        <input type="hidden" name="intent" value="new-code" />
        <h2 className="font-semibold">Your friend code</h2>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.2em]">{friendCode}</p>
        <p className="mt-2 text-sm text-stone-600">
          Your old code and invite links will stop working. People who follow you keep following you.
        </p>
        <button type="submit" disabled={submitting} className={`mt-3 ${BUTTON}`}>
          Get a new code
        </button>
      </Form>
      <section aria-labelledby="leave-friends" className={CARD}>
        <h2 id="leave-friends" className="font-semibold">
          Leave Friends
        </h2>
        {confirmLeave ? <LeaveConfirmation submitting={submitting} /> : <LeaveLink />}
      </section>
    </div>
  );
}

function LeaveLink() {
  return (
    <Link to="?leave" className={`mt-3 inline-flex items-center ${BUTTON}`}>
      Leave Friends…
    </Link>
  );
}

/** What leaving does, and the button that does it. */
function LeaveConfirmation({ submitting }: { submitting: boolean }) {
  return (
    <Form method="post" className="mt-2">
      <input type="hidden" name="intent" value="leave" />
      <p className="text-sm text-stone-700">
        Your name and code go, and so do the people you follow and who follow you, without anyone being told. You can
        start Friends again a day after leaving. If you're deleting your Questionable Focus account, leave Friends
        first.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={submitting} className={BUTTON}>
          Leave Friends now
        </button>
        <Link to="?" className={`inline-flex items-center ${BUTTON}`}>
          Stay
        </Link>
      </div>
    </Form>
  );
}
