import { Link } from "react-router";

import { headerControlClasses } from "./header-control";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "./IconTooltip";

/** The header's link to `/friends`: two people, named "Friends" by its tooltip. */
export function FriendsLink() {
  const { triggerProps, tooltip } = useIconTooltip("Friends");
  return (
    <Link to="/friends" {...triggerProps} className={`${headerControlClasses("icon")} ${TOOLTIP_ANCHOR_CLASS}`}>
      <TwoPeopleIcon />
      {tooltip}
    </Link>
  );
}

/** Two friends side by side, one a step behind the other, drawn in outline like the Stats icon. */
function TwoPeopleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-6"
    >
      <circle cx="7.5" cy="8.5" r="2.75" />
      <circle cx="16.5" cy="8.5" r="2.75" />
      <path d="M2.5 19.5c0-2.9 2.2-5 5-5s5 2.1 5 5" />
      <path d="M13.6 15.4a5 5 0 0 1 2.9-.9c2.8 0 5 2.1 5 5" />
    </svg>
  );
}
