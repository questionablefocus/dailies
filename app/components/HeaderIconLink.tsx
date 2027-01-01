import type { ReactNode } from "react";
import { Link } from "react-router";

import { headerControlClasses } from "./header-control";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "./IconTooltip";

/**
 * A header link shown as an icon alone, named by its tooltip: a 44 px target with a 24×24 outline drawing, whose
 * shapes are `children`, so every header icon has the same stroke and size.
 */
export function HeaderIconLink({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  const { triggerProps, tooltip } = useIconTooltip(label);
  return (
    <Link to={to} {...triggerProps} className={`${headerControlClasses("icon")} ${TOOLTIP_ANCHOR_CLASS}`}>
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
        {children}
      </svg>
      {tooltip}
    </Link>
  );
}
