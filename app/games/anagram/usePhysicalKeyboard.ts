import { useEffect, useEffectEvent } from "react";

interface PhysicalKeyboardHandlers {
  onLetter: (letter: string) => void;
  onDelete: () => void;
  onEnter: () => void;
}

/** Lets players build words on a physical keyboard: letters, Backspace/Delete and Enter. */
export function usePhysicalKeyboard(handlers: PhysicalKeyboardHandlers) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isTypingInFormField(event.target) ||
      isInDialog(event.target)
    ) {
      return;
    }

    if (/^[a-z]$/i.test(event.key)) {
      handlers.onLetter(event.key.toLowerCase());
    } else if (event.key === "Backspace" || event.key === "Delete") {
      handlers.onDelete();
    } else if (event.key === "Enter") {
      handlers.onEnter();
    } else {
      return;
    }
    // Stops a focused button (for example the last tapped letter) from also being pressed.
    event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}

function isTypingInFormField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** Keys pressed while a dialog (such as How to play) is open belong to it, not to the game. */
function isInDialog(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("dialog") !== null;
}
