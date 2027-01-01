import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useIsHydrated } from "../hooks/useIsHydrated";
import { BUTTON_CLASS, CARD_CLASS } from "./classes";
import { InviteAFriend } from "./InviteAFriend";

/** The code friends follow you with, ready to copy, the name they'll see, and your invite link to share. */
export function YourFriendCode({
  displayName,
  friendCode,
  inviteUrl,
}: {
  displayName: string;
  friendCode: string;
  inviteUrl: string;
}) {
  return (
    <section aria-labelledby="your-friend-code" className={CARD_CLASS}>
      <h2 id="your-friend-code" className="font-semibold">
        Your friend code
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        Friends follow you with this code. They see you as <strong className="text-stone-900">{displayName}</strong>.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="font-mono text-3xl font-semibold tracking-[0.2em]">{friendCode}</span>
        <CopyButton text={friendCode} />
      </div>
      <div className="mt-3">
        <InviteAFriend inviteUrl={inviteUrl} />
      </div>
    </section>
  );
}

function CopyButton({ text }: { text: string }) {
  const { status, copy } = useCopyToClipboard();
  // Copying needs the page's JavaScript, so the button waits for it rather than doing nothing when pressed.
  const hydrated = useIsHydrated();
  return (
    <>
      <button type="button" onClick={() => copy(text)} disabled={!hydrated} className={BUTTON_CLASS}>
        Copy
      </button>
      <output className="text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && "Couldn't copy your code"}
      </output>
    </>
  );
}
