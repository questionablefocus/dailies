import { Link } from "react-router";

import { headerControlClasses } from "./header-control";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "./IconTooltip";

/** The header's link to `/stats`: a bar chart, named "Stats" by its tooltip. */
export function StatsLink() {
  const { triggerProps, tooltip } = useIconTooltip("Stats");
  return (
    <Link to="/stats" {...triggerProps} className={`${headerControlClasses("icon")} ${TOOLTIP_ANCHOR_CLASS}`}>
      <BarChartIcon />
      {tooltip}
    </Link>
  );
}

function BarChartIcon() {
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
      <path d="M3 20h18" />
      <rect x="5" y="13" width="3.5" height="7" rx="1" />
      <rect x="10.25" y="5" width="3.5" height="15" rx="1" />
      <rect x="15.5" y="9.5" width="3.5" height="10.5" rx="1" />
    </svg>
  );
}
