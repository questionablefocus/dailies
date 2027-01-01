import { useSignInHref } from "./sign-in-href";
import { useAccount } from "./use-account";

/** The one place Dailies suggests signing in, on the stats page: only to someone signed out, where signing in works. */
export function KeepYourStreakPrompt() {
  const account = useAccount();
  const href = useSignInHref();
  if (account?.signIn !== "signed-out") return null;
  return (
    <p className="mb-4 text-stone-600">
      <a href={href} className="font-medium text-stone-900 underline">
        Sign in to keep your streak on every device
      </a>
    </p>
  );
}
