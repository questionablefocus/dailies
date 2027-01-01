import { HeaderIconLink } from "./HeaderIconLink";

/** The header's link to `/stats`: a bar chart, named "Stats" by its tooltip. */
export function StatsLink() {
  return (
    <HeaderIconLink to="/stats" label="Stats">
      <path d="M3 20h18" />
      <rect x="5" y="13" width="3.5" height="7" rx="1" />
      <rect x="10.25" y="5" width="3.5" height="15" rx="1" />
      <rect x="15.5" y="9.5" width="3.5" height="10.5" rx="1" />
    </HeaderIconLink>
  );
}
