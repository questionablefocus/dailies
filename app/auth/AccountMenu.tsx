import { headerControlClasses } from "../components/header-control";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "../components/IconTooltip";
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
    <a href={href} className={headerControlClasses("text")}>
      Sign in
    </a>
  );
}

function SignedInMenu({ name, picture }: { name: string; picture: string | null }) {
  return (
    <details className="group relative">
      <AccountSummary name={name} picture={picture} />
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-stone-200 bg-white p-1 shadow-lg">
        <p className="truncate px-3 py-2 text-sm text-stone-500">{name}</p>
        <SignOutForm />
      </div>
    </details>
  );
}

/**
 * Opens the menu, named "Account: <name>". It shows the account's picture, with the name as its tooltip (hidden while
 * the menu, which shows the name, is open), or the name itself when there's no picture.
 */
function AccountSummary({ name, picture }: { name: string; picture: string | null }) {
  const { triggerProps, tooltip } = useIconTooltip(name, { placement: "below-end", label: `Account: ${name}` });
  return (
    <summary
      {...triggerProps}
      className={`${headerControlClasses(picture ? "icon" : "text")} ${TOOLTIP_ANCHOR_CLASS} list-none [&::-webkit-details-marker]:hidden`}
    >
      {picture ? (
        <>
          <img src={picture} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" />
          <span className="group-open:hidden">{tooltip}</span>
        </>
      ) : (
        <span className="max-w-32 truncate">{name}</span>
      )}
    </summary>
  );
}
