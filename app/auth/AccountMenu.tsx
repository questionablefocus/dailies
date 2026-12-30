import type { AccountState } from "./account";
import { useSignInHref } from "./sign-in-href";
import { SignOutForm } from "./SignOutForm";

/** The header's corner for signing in: a "Sign in" link, or the account's name or picture with a menu. */
export function AccountMenu({ account }: { account: AccountState }) {
  if (account.signIn === "unavailable") return null;
  if (account.signIn === "signed-out") return <SignInLink />;
  return <SignedInMenu name={account.name} picture={account.picture} />;
}

function SignInLink() {
  const href = useSignInHref();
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
        <SignOutForm />
      </div>
    </details>
  );
}
