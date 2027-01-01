import { Form, useNavigation } from "react-router";

import type { ChangeAnswer } from "../../server/social/social";
import { CARD_CLASS } from "./classes";
import { DisplayNameField } from "./DisplayNameField";
import { FriendsAnswer } from "./FriendsAnswer";

/**
 * Starting Friends: the player chooses the name their friends see, suggested from their account's first name, and
 * nothing is stored until they press "Get my friend code" (or, from an invite link, "Follow", which starts Friends and
 * follows: `intent` and `submitLabel`).
 */
export function NameStep({
  name,
  problem,
  answer,
  intent = "start",
  submitLabel = "Get my friend code",
}: {
  name: string;
  problem?: string;
  answer?: ChangeAnswer;
  intent?: string;
  submitLabel?: string;
}) {
  const submitting = useNavigation().state === "submitting";
  return (
    <Form method="post" className={CARD_CLASS}>
      <input type="hidden" name="intent" value={intent} />
      {answer && <FriendsAnswer answer={answer} className="mb-3" />}
      <DisplayNameField label="Choose the name your friends see" name={name} problem={problem} />
      <button
        type="submit"
        disabled={submitting}
        className="mt-4 min-h-11 rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </Form>
  );
}
