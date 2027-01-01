import { HeaderIconLink } from "./HeaderIconLink";

/** The header's link to `/friends`: two friends side by side, one a step behind, named "Friends" by its tooltip. */
export function FriendsLink() {
  return (
    <HeaderIconLink to="/friends" label="Friends">
      <circle cx="7.5" cy="8.5" r="2.75" />
      <circle cx="16.5" cy="8.5" r="2.75" />
      <path d="M2.5 19.5c0-2.9 2.2-5 5-5s5 2.1 5 5" />
      <path d="M13.6 15.4a5 5 0 0 1 2.9-.9c2.8 0 5 2.1 5 5" />
    </HeaderIconLink>
  );
}
