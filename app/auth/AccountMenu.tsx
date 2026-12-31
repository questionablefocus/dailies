import { useId } from "react";

import { HEADER_CONTROL_CLASSES } from "../components/header-control";
import { useIconTooltip } from "../components/IconTooltip";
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
    <a href={href} className={`${HEADER_CONTROL_CLASSES} px-3`}>
      Sign in
    </a>
  );
}

function SignedInMenu({ name, picture }: { name: string; picture: string | null }) {
  return (
    <details className="group relative">
      {picture ? <PictureSummary name={name} picture={picture} /> : <NameSummary name={name} />}
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-stone-200 bg-white p-1 shadow-lg">
        <p className="truncate px-3 py-2 text-sm text-stone-500">{name}</p>
        <SignOutForm />
      </div>
    </details>
  );
}

const SUMMARY_CLASSES = `${HEADER_CONTROL_CLASSES} list-none [&::-webkit-details-marker]:hidden`;

/** The account's picture, with the account's name as its tooltip (hidden while the menu is open, which shows the name). */
function PictureSummary({ name, picture }: { name: string; picture: string }) {
  const prefixId = useId();
  const { labelledBy, hoverArea, tooltip } = useIconTooltip(name, { align: "end" });
  return (
    <summary aria-labelledby={`${prefixId} ${labelledBy}`} {...hoverArea} className={`${SUMMARY_CLASSES} w-11`}>
      <span id={prefixId} hidden>
        Account:
      </span>
      <img src={picture} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" />
      <span className="group-open:hidden">{tooltip}</span>
    </summary>
  );
}

function NameSummary({ name }: { name: string }) {
  return (
    <summary aria-label={`Account: ${name}`} className={`${SUMMARY_CLASSES} px-3`}>
      <span className="max-w-32 truncate">{name}</span>
    </summary>
  );
}
