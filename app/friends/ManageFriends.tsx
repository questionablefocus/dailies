import type { ReactNode } from "react";
import { Link } from "react-router";

import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useIsHydrated } from "../hooks/useIsHydrated";
import { ROW_BUTTON_CLASS } from "./classes";

/**
 * The quiet part of `/friends`, at the bottom: the code friends follow you with, ready to copy, any `invite` the page
 * puts under it, and the ways to the people you follow, who follow you, and your settings.
 */
export function ManageFriends({
  friendCode,
  following,
  invite,
}: {
  friendCode: string;
  following: number;
  invite?: ReactNode;
}) {
  return (
    <div className="grid gap-2 border-t border-stone-200 pt-4">
      <section aria-labelledby="your-friend-code" className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="your-friend-code" className="text-sm text-stone-600">
          Your friend code
        </h2>
        <span className="font-mono text-xl font-semibold tracking-[0.2em]">{friendCode}</span>
        <CopyButton text={friendCode} />
      </section>
      {invite}
      <nav aria-label="Your friends" className="flex flex-wrap gap-x-6">
        <FriendsLink to="/friends/following">{`Following · ${following}`}</FriendsLink>
        <FriendsLink to="/friends/followers">Followers</FriendsLink>
        <FriendsLink to="/friends/settings">Settings</FriendsLink>
      </nav>
    </div>
  );
}

function FriendsLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center font-medium underline">
      {children}
    </Link>
  );
}

function CopyButton({ text }: { text: string }) {
  const { status, copy } = useCopyToClipboard();
  // Copying needs the page's JavaScript, so the button waits for it rather than doing nothing when pressed.
  const hydrated = useIsHydrated();
  return (
    <>
      <button type="button" onClick={() => copy(text)} disabled={!hydrated} className={ROW_BUTTON_CLASS}>
        Copy
      </button>
      <output className="text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && "Couldn't copy your code"}
      </output>
    </>
  );
}
