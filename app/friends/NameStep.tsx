import { Form, useNavigation } from "react-router";

import type { ChangeAnswer } from "../../server/social/social";
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from "./classes";
import { DisplayNameField } from "./DisplayNameField";
import { FriendsAnswer } from "./FriendsAnswer";

/** What the name step's button does, and what it says: start Friends, or, from an invite link, start and follow. */
const MODES = {
  start: "Get my friend code",
  "start-and-follow": "Follow",
} as const;

/**
 * Starting Friends: the player chooses the name their friends see, suggested from their account's first name, and
 * nothing is stored until they press "Get my friend code" (or, from an invite link, "Follow", which starts Friends and
 * follows).
 */
export function NameStep({
  name,
  problem,
  answer,
  mode = "start",
}: {
  name: string;
  problem?: string;
  answer?: ChangeAnswer;
  mode?: keyof typeof MODES;
}) {
  const submitting = useNavigation().state === "submitting";
  return (
    <Form method="post" className={CARD_CLASS}>
      <input type="hidden" name="intent" value={mode} />
      {answer && <FriendsAnswer answer={answer} className="mb-3" />}
      <DisplayNameField label="Choose the name your friends see" name={name} problem={problem} />
      <button type="submit" disabled={submitting} className={`mt-4 ${PRIMARY_BUTTON_CLASS}`}>
        {MODES[mode]}
      </button>
    </Form>
  );
}
