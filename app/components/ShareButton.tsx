import { useState } from "react";

import { GameButton } from "./GameButton";

type ShareStatus = "idle" | "copied" | "failed";

const COPIED_MESSAGE_MS = 2500;

/**
 * Shares the result with the Web Share API where available, otherwise copies it to the clipboard. `text` already ends
 * with the puzzle's link (`url`), which Web Share also gets on its own, for apps that only take a link.
 */
export function ShareButton({ text, url }: { text: string; url: string }) {
  const [status, setStatus] = useState<ShareStatus>("idle");

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), COPIED_MESSAGE_MS);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <GameButton
        onClick={share}
        className="rounded-full bg-stone-900 px-5 py-2 font-medium text-white hover:bg-stone-700"
      >
        Share
      </GameButton>
      <output className="text-sm text-stone-600">
        {status === "copied" && "Copied"}
        {status === "failed" && "Couldn't copy your result"}
      </output>
    </div>
  );
}
