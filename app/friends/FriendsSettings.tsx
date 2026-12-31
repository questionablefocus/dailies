import { Form, Link, useNavigation } from "react-router";

import type { BlockedPerson, ChangeAnswer } from "../../server/social/social";
import { BUTTON_CLASS, CARD_CLASS, ROW_BUTTON_CLASS } from "./classes";
import { DisplayNameField } from "./DisplayNameField";
import { FriendsAnswer } from "./FriendsAnswer";

/** Settings as the page shows them: the name friends see, what's in the name box, the code and Leave's confirmation. */
export interface SettingsShown {
  displayName: string;
  /** The name in the box: yours, or the one just refused. */
  nameInTheBox: string;
  nameProblem?: string;
  friendCode: string;
  blocked: BlockedPerson[];
  confirmLeave: boolean;
  answer?: ChangeAnswer;
}

/**
 * Your name, your code with New code, the people you've blocked with Unblock, and Leave Friends (asked twice: its first
 * press shows what leaving does).
 */
export function FriendsSettings({
  displayName,
  nameInTheBox,
  nameProblem,
  friendCode,
  blocked,
  confirmLeave,
  answer,
}: SettingsShown) {
  const submitting = useNavigation().state === "submitting";
  return (
    <div className="grid gap-4">
      {answer && <FriendsAnswer answer={answer} />}
      <Form method="post" className={CARD_CLASS}>
        <input type="hidden" name="intent" value="rename" />
        <DisplayNameField label="The name your friends see" name={nameInTheBox} problem={nameProblem} />
        <p className="mt-2 text-sm text-stone-600">
          They see you as <strong className="text-stone-900">{displayName}</strong>.
        </p>
        <button type="submit" disabled={submitting} className={`mt-3 ${BUTTON_CLASS}`}>
          Save name
        </button>
      </Form>
      <Form method="post" className={CARD_CLASS}>
        <input type="hidden" name="intent" value="new-code" />
        <h2 className="font-semibold">Your friend code</h2>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.2em]">{friendCode}</p>
        <p className="mt-2 text-sm text-stone-600">
          Your old code and invite links will stop working. People who follow you keep following you.
        </p>
        <button type="submit" disabled={submitting} className={`mt-3 ${BUTTON_CLASS}`}>
          Get a new code
        </button>
      </Form>
      <BlockedList blocked={blocked} submitting={submitting} />
      <section aria-labelledby="leave-friends" className={CARD_CLASS}>
        <h2 id="leave-friends" className="font-semibold">
          Leave Friends
        </h2>
        {confirmLeave ? (
          <LeaveConfirmation submitting={submitting} />
        ) : (
          <Link to="?leave" className={`mt-3 inline-flex items-center ${BUTTON_CLASS}`}>
            Leave Friends…
          </Link>
        )}
      </section>
    </div>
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
        <button type="submit" disabled={submitting} className={BUTTON_CLASS}>
          Leave Friends now
        </button>
        <Link to="?" className={`inline-flex items-center ${BUTTON_CLASS}`}>
          Stay
        </Link>
      </div>
    </Form>
  );
}

/** The people you've blocked, each with Unblock (which brings back no follow), by their names now. */
function BlockedList({ blocked, submitting }: { blocked: BlockedPerson[]; submitting: boolean }) {
  return (
    <section aria-labelledby="blocked" className={CARD_CLASS}>
      <h2 id="blocked" className="font-semibold">
        Blocked
      </h2>
      {blocked.length === 0 ? (
        <p className="mt-1 text-sm text-stone-600">You haven't blocked anyone.</p>
      ) : (
        <ul aria-labelledby="blocked" className="mt-2 divide-y divide-stone-200">
          {blocked.map((person) => {
            const name = person.displayName ?? "Someone who left Friends";
            return (
              <li key={person.publicId} className="flex min-h-11 items-center gap-2 py-1">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <Form method="post">
                  <input type="hidden" name="intent" value="unblock" />
                  <input type="hidden" name="person" value={person.publicId} />
                  <button
                    type="submit"
                    aria-label={`Unblock ${name}`}
                    disabled={submitting}
                    className={ROW_BUTTON_CLASS}
                  >
                    Unblock
                  </button>
                </Form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
