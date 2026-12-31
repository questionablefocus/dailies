import { useEffect, useRef, useState } from "react";

export type CopyStatus = "idle" | "copied" | "failed";

/** How long "Copied" shows after a copy. */
const COPIED_MESSAGE_MS = 2500;

/** Copies text to the clipboard, with a status for the message beside the button: "copied" for a while, or "failed". */
export function useCopyToClipboard() {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  async function copy(text: string) {
    clearTimeout(resetTimer.current);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      resetTimer.current = setTimeout(() => setStatus("idle"), COPIED_MESSAGE_MS);
    } catch {
      setStatus("failed");
    }
  }

  return { status, copy };
}
