import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useIsHydrated } from "../hooks/useIsHydrated";
import { GameButton } from "./GameButton";

/**
 * Shares some text and a link with the Web Share API where available, giving each its own field so the share target
 * places the link once; otherwise copies the text to the clipboard with the link on its last line. `url` may be a
 * path, resolved against the page's address when shared. Centred where a game puts it (`align="start"` to line it up
 * with what's above), with room kept under it for the copied message so nothing moves when it shows. It waits for the
 * page's JavaScript, which sharing needs, rather than doing nothing when pressed.
 */
export function ShareButton({
  text,
  url,
  label = "Share",
  whenCopyFails = "Couldn't copy your result",
  align = "center",
}: {
  text: string;
  url: string;
  label?: string;
  /** What to say when copying fails: a game's result by default. */
  whenCopyFails?: string;
  align?: "center" | "start";
}) {
  const { status, copy } = useCopyToClipboard();
  const hydrated = useIsHydrated();

  async function share() {
    const link = new URL(url, location.href).href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url: link });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copy(`${text}\n${link}`);
  }

  return (
    <div className={`flex w-full flex-col gap-1 ${align === "center" ? "items-center" : "items-start"}`}>
      <GameButton
        onClick={share}
        disabled={!hydrated}
        className="min-h-11 rounded-full bg-stone-900 px-5 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
      >
        {label}
      </GameButton>
      <output className="min-h-5 text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && whenCopyFails}
      </output>
    </div>
  );
}
