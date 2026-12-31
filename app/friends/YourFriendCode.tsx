import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useIsHydrated } from "../hooks/useIsHydrated";

/** The code friends follow you with, ready to copy, and the name they'll see. */
export function YourFriendCode({ displayName, friendCode }: { displayName: string; friendCode: string }) {
  return (
    <section aria-labelledby="your-friend-code" className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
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
    </section>
  );
}

function CopyButton({ text }: { text: string }) {
  const { status, copy } = useCopyToClipboard();
  // Copying needs the page's JavaScript, so the button waits for it rather than doing nothing when pressed.
  const hydrated = useIsHydrated();
  return (
    <>
      <button
        type="button"
        onClick={() => copy(text)}
        disabled={!hydrated}
        className="min-h-11 rounded-full border border-stone-300 px-5 font-medium hover:bg-stone-100 disabled:opacity-60"
      >
        Copy
      </button>
      <output className="text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && "Couldn't copy your code"}
      </output>
    </>
  );
}
