import { useEffect, useRef, useState } from "react";

import { GameButton } from "./GameButton";

type ShareStatus = "idle" | "copied" | "failed";

const COPIED_MESSAGE_MS = 2500;

/**
 * Shares the result and the puzzle's link with the Web Share API where available, giving each its own field so the
 * share target places the link once. Otherwise copies the result to the clipboard with the link on its last line.
 * Centred wherever a game puts it, with room kept under it for the copied message so nothing moves when it shows.
 */
export function ShareButton({ result, url }: { result: string; url: string }) {
  const [status, setStatus] = useState<ShareStatus>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  async function share() {
    clearTimeout(resetTimer.current);
    resetTimer.current = undefined;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: result, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${result}\n${url}`);
      setStatus("copied");
      resetTimer.current = setTimeout(() => {
        resetTimer.current = undefined;
        setStatus("idle");
      }, COPIED_MESSAGE_MS);
    } catch {
      setStatus("failed");
    }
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
