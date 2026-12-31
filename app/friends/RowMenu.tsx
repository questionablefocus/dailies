import type { ReactNode } from "react";
import { Form } from "react-router";

import type { FollowedPerson } from "../../server/social/social";
import { ROW_BUTTON_CLASS } from "./classes";

/** A list row's other changes behind "More": a disclosure, so it opens without JavaScript too. */
export function RowMenu({ person, children }: { person: FollowedPerson; children: ReactNode }) {
  return (
    <details className="relative">
      <summary
        aria-label={`More for ${person.displayName}`}
        className={`inline-flex cursor-pointer list-none items-center ${ROW_BUTTON_CLASS}`}
      >
        More
      </summary>
      <div className="absolute right-0 z-10 mt-1 grid w-64 gap-3 rounded-lg border border-stone-200 bg-white p-3 shadow-lg">
        {children}
      </div>
    </details>
  );
}

/** Block, with what it does said beside the button, as its confirmation. */
export function BlockForm({ person, submitting }: { person: FollowedPerson; submitting: boolean }) {
  return (
    <Form method="post">
      <input type="hidden" name="intent" value="block" />
      <input type="hidden" name="person" value={person.publicId} />
      <p className="text-sm text-stone-700">
        {`${person.displayName} won't be able to follow you, and you'll stop following each other.`}
      </p>
      <button type="submit" disabled={submitting} className={`mt-2 ${ROW_BUTTON_CLASS}`}>
        {`Block ${person.displayName}`}
      </button>
    </Form>
  );
}
