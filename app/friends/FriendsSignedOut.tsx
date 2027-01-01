import type { AccountState } from "../auth/account";
import { useSignInHref } from "../auth/sign-in-href";
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from "./classes";

/**
 * What Friends is (or, on an invite link, what to do: `message` and `signInLabel`), for someone signed out, with a
 * way to sign in that comes back to the page, where signing in works.
 */
export function FriendsSignedOut({
  signIn,
  message = "Follow your friends and see how you compare on each day's puzzles.",
  signInLabel = "Sign in to use Friends",
}: {
  signIn: Exclude<AccountState["signIn"], "signed-in">;
  message?: string;
  signInLabel?: string;
}) {
  const href = useSignInHref();
  return (
    <div className={CARD_CLASS}>
      <p>{message}</p>
      {signIn === "signed-out" ? (
        <a href={href} className={`mt-4 inline-flex items-center ${PRIMARY_BUTTON_CLASS}`}>
          {signInLabel}
        </a>
      ) : (
        <p className="mt-2 text-stone-600">Friends isn't available here.</p>
      )}
    </div>
  );
}
