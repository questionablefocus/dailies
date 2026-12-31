import { Form } from "react-router";

import { ROW_BUTTON_CLASS } from "./classes";

interface PersonChangeFormProps {
  /** The change the form asks for, as the page's action knows it. */
  intent: string;
  personId: string;
  personName: string;
  /** What the button says; it's named `${action} ${personName}`, so each row's buttons tell their person apart. */
  action: string;
  submitting: boolean;
  /** The id of what the button does, said beside it. */
  describedBy?: string;
}

/** A change to one person in a Friends list (Unfollow, Follow back, Remove, Block, Unblock): a form with one button. */
export function PersonChangeForm({
  intent,
  personId,
  personName,
  action,
  submitting,
  describedBy,
}: PersonChangeFormProps) {
  return (
    <Form method="post">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="person" value={personId} />
      <button
        type="submit"
        aria-label={`${action} ${personName}`}
        aria-describedby={describedBy}
        disabled={submitting}
        className={ROW_BUTTON_CLASS}
      >
        {action}
      </button>
    </Form>
  );
}
