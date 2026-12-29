import { useEffect, useEffectEvent } from "react";

/**
 * True when a key press belongs to whatever has focus rather than to the game: any key typed in a form field, and
 * Enter or Space on a focused button or link (which presses it). Letters and Backspace still reach the game from a
 * focused button, such as the "?" button after How to play closes.
 */
export function keyBelongsToFocusedControl(event: KeyboardEvent): boolean {
  if (!(event.target instanceof Element)) return false;
  if (event.target.closest("input, textarea, select")) return true;
  return (event.key === "Enter" || event.key === " ") && event.target.closest("button, a") !== null;
}

/**
 * The other half of the rule, for buttons a pointer user presses mid-game (game keys, letter tiles, Share, How to
 * play): pressing one doesn't move focus to it, so a physical Enter afterwards goes to the game instead of pressing
 * the button again. Keyboard users still Tab to buttons and focus them as usual.
 */
export function keepFocusOffOnPointerDown(event: { preventDefault(): void }): void {
  event.preventDefault();
}

export interface PhysicalKeyboardHandlers {
  /** A letter key, as a lowercase letter a–z. */
  onLetter(letter: string): void;
  onBackspace(): void;
  onEnter(): void;
  /** Delete, for games where it removes a letter too. Without it, Delete is left to the browser. */
  onDelete?(): void;
}

/**
 * Lets players play on a physical keyboard: letters, Backspace (and Delete, if the game takes it) and Enter. Keys with
 * Ctrl, Cmd or Alt, and keys that belong to the focused control, are left alone. Keys the game takes don't also reach
 * the browser.
 */
export function usePhysicalKeyboard(handlers: PhysicalKeyboardHandlers) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || keyBelongsToFocusedControl(event)) return;
    const handle = gameKeyHandler(event.key, handlers);
    if (!handle) return;
    event.preventDefault();
    handle();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

function gameKeyHandler(key: string, handlers: PhysicalKeyboardHandlers): (() => void) | undefined {
  if (/^[a-z]$/i.test(key)) return () => handlers.onLetter(key.toLowerCase());
  if (key === "Backspace") return handlers.onBackspace;
  if (key === "Delete") return handlers.onDelete;
  if (key === "Enter") return handlers.onEnter;
  return undefined;
}
