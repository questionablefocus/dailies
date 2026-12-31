import { type FormEvent, useRef, useState } from "react";

import { sendAllUnsentProgress } from "../play/progress-saver";
import { dropAllUnsentProgress } from "../play/unsent-progress";

/** How long signing out waits for unsent progress to be sent before saying some couldn't be. */
const LAST_SEND_TIMEOUT_MS = 10_000;

/**
 * The account menu's sign-out buttons. Progress this browser hasn't sent yet belongs to the account, so it's sent
 * first; if some still can't be, the menu says so and signing out anyway drops it, rather than saving it later as the
 * anonymous player the device becomes (PLAN.md decisions log).
 */
/** Where a sign-out is: not started, sending unsent progress first, or held because some couldn't be sent. */
type SignOutStep = { step: "ready" } | { step: "sending" } | { step: "held"; action: string };

export function SignOutForm() {
  const form = useRef<HTMLFormElement>(null);
  const [signOut, setSignOut] = useState<SignOutStep>({ step: "ready" });

  async function signOutOnceProgressIsSent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Browsers without `SubmitEvent.submitter` (Safari before 15.4) sign out of Dailies only.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const action = submitter instanceof HTMLButtonElement ? submitter.formAction : "/auth/sign-out";
    setSignOut({ step: "sending" });
    if (await sendAllUnsentProgress({ giveUpAfterMs: LAST_SEND_TIMEOUT_MS })) submitTo(action);
    else setSignOut({ step: "held", action });
  }

  function signOutAnyway(action: string) {
    dropAllUnsentProgress();
    submitTo(action);
  }

  /** Submits the form to `action` as the browser would, without going through `onSubmit` again. */
  function submitTo(action: string) {
    if (!form.current) return;
    form.current.action = action;
    form.current.submit();
  }

  return (
    <form ref={form} method="post" action="/auth/sign-out" onSubmit={signOutOnceProgressIsSent}>
      {signOut.step === "held" ? (
        <div role="alert" className="px-3 py-2">
          <p className="text-sm text-stone-700">Some progress from this device has not been saved yet.</p>
          <SignOutButton type="button" onClick={() => signOutAnyway(signOut.action)}>
            Sign out anyway
          </SignOutButton>
          <SignOutButton type="button" onClick={() => setSignOut({ step: "ready" })}>
            Stay signed in
          </SignOutButton>
        </div>
      ) : (
        <>
          <SignOutButton disabled={signOut.step === "sending"} formAction="/auth/sign-out">
            Sign out
          </SignOutButton>
          <SignOutButton disabled={signOut.step === "sending"} formAction="/auth/sign-out-of-all-apps">
            Sign out of all apps
          </SignOutButton>
        </>
      )}
    </form>
  );
}

function SignOutButton({
  type = "submit",
  formAction,
  disabled = false,
  onClick,
  children,
}: {
  type?: "submit" | "button";
  formAction?: string;
  disabled?: boolean;
  onClick?: () => void;
  children: string;
}) {
  return (
    <button
      type={type}
      formAction={formAction}
      disabled={disabled}
      onClick={onClick}
      className="block w-full rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-stone-100 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
