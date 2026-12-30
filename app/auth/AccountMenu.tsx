import { useLocation } from "react-router";

import type { AccountState } from "./account";
import { SIGN_OUT_OF_ALL_APPS } from "./sign-out-scope";

/** The header's corner for signing in: a "Sign in" link, or the account's name or picture with a menu. */
export function AccountMenu({ account }: { account: AccountState }) {
  if (account.signIn === "unavailable") return null;
  if (account.signIn === "signed-out") return <SignInLink />;
  return <SignedInMenu name={account.name} picture={account.picture} />;
}

/** Signs in, coming back to this page. A document link: signing in leaves the app for the auth service. */
function SignInLink() {
  const { pathname, search } = useLocation();
  const href = `/auth/sign-in?return_to=${encodeURIComponent(pathname + search)}`;
  return (
    <a href={href} className="text-sm font-medium text-stone-700 hover:text-stone-950">
      Sign in
    </a>
  );
}

function SignedInMenu({ name, picture }: { name: string; picture: string | null }) {
  return (
    <details className="relative">
      <summary
        aria-label={`Account: ${name}`}
        className="flex cursor-pointer list-none items-center gap-2 rounded-full text-sm font-medium text-stone-700 hover:text-stone-950 [&::-webkit-details-marker]:hidden"
      >
        {picture ? (
          <img src={picture} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" />
        ) : (
          <span className="max-w-32 truncate">{name}</span>
        )}
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-stone-200 bg-white p-1 shadow-lg">
        <p className="truncate px-3 py-2 text-sm text-stone-500">{name}</p>
        <form method="post" action="/auth/sign-out">
          <SignOutButton>Sign out</SignOutButton>
          <SignOutButton scope={SIGN_OUT_OF_ALL_APPS}>Sign out of all apps</SignOutButton>
        </form>
      </div>
    </details>
  );
}

function SignOutButton({ scope, children }: { scope?: string; children: string }) {
  return (
    <button
      type="submit"
      name={scope && "scope"}
      value={scope}
      className="block w-full rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-stone-100"
    >
      {children}
    </button>
  );
}
