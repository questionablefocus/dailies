import { type ReactNode, useId } from "react";

import type { FollowedPerson } from "../../server/social/social";
import { ROW_BUTTON_CLASS } from "./classes";
import { PersonChangeForm } from "./PersonChangeForm";

/**
 * A list row's other changes behind "More": a disclosure, so it opens without JavaScript too, and one of a group, so
 * opening one closes any other.
 */
export function RowMenu({ person, children }: { person: FollowedPerson; children: ReactNode }) {
  return (
    <details name="friends-row-menu" className="relative">
      <summary
        aria-label={`More for ${person.displayName}`}
        className={`inline-flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden ${ROW_BUTTON_CLASS}`}
      >
        More
      </summary>
      <div className="absolute right-0 z-10 mt-1 grid w-64 gap-3 rounded-lg border border-stone-200 bg-white p-3 [overflow-wrap:anywhere] shadow-lg">
        {children}
      </div>
    </details>
  );
}

/** Block, with what it does said beside the button (and tied to it), as its confirmation. */
export function BlockForm({ person, submitting }: { person: FollowedPerson; submitting: boolean }) {
  const whatBlockingDoes = useId();
  return (
    <div className="grid gap-2">
      <p id={whatBlockingDoes} className="text-sm text-stone-700">
        {`${person.displayName} won't be able to follow you, and you'll stop following each other.`}
      </p>
      <PersonChangeForm
        intent="block"
        personId={person.publicId}
        personName={person.displayName}
        action="Block"
        submitting={submitting}
        describedBy={whatBlockingDoes}
      />
    </div>
  );
}
