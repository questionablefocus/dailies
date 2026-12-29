import { useEffect, useEffectEvent } from "react";

import { keyBelongsToFocusedControl } from "~/components/physical-keyboard";

interface PhysicalKeyboardHandlers {
  onLetter: (letter: string) => void;
  onDelete: () => void;
  onEnter: () => void;
}

/** Lets players build words on a physical keyboard: letters, Backspace/Delete and Enter. */
export function usePhysicalKeyboard(handlers: PhysicalKeyboardHandlers) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || keyBelongsToFocusedControl(event)) return;

    if (/^[a-z]$/i.test(event.key)) {
      handlers.onLetter(event.key.toLowerCase());
    } else if (event.key === "Backspace" || event.key === "Delete") {
      handlers.onDelete();
    } else if (event.key === "Enter") {
      handlers.onEnter();
    } else {
      return;
    }
    // The game has handled the key, so the browser doesn't act on it too.
    event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
