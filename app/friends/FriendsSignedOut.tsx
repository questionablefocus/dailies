import type { AccountState } from "../auth/account";
import { useSignInHref } from "../auth/sign-in-href";

/** What Friends is, for someone signed out, with a way to sign in where signing in works. */
export function FriendsSignedOut({ signIn }: { signIn: Exclude<AccountState["signIn"], "signed-in"> }) {
  const href = useSignInHref();
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <p>Follow your friends and see how you compare on each day's puzzles.</p>
      {signIn === "signed-out" ? (
        <a
          href={href}
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700"
        >
          Sign in to use Friends
        </a>
      ) : (
        <p className="mt-2 text-stone-600">Friends isn't available here.</p>
      )}
    </div>
  );
}
