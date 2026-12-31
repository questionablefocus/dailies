import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { GameButton } from "./GameButton";

/**
 * Shares the result and the puzzle's link with the Web Share API where available, giving each its own field so the
 * share target places the link once. Otherwise copies the result to the clipboard with the link on its last line.
 * Centred wherever a game puts it, with room kept under it for the copied message so nothing moves when it shows.
 */
export function ShareButton({ result, url }: { result: string; url: string }) {
  const { status, copy } = useCopyToClipboard();

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: result, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copy(`${result}\n${url}`);
  }

  return (
    <div className="flex w-full flex-col items-center gap-1">
      <GameButton
        onClick={share}
        className="rounded-full bg-stone-900 px-5 py-2 font-medium text-white hover:bg-stone-700"
      >
        Share
      </GameButton>
      <output className="min-h-5 text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && "Couldn't copy your result"}
      </output>
    </div>
  );
}
