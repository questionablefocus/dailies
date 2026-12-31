import { useEffect, useEffectEvent } from "react";

/**
 * True when a key press belongs to whatever has focus rather than to the game: any key while a modal dialog is open,
 * any key typed in a form field, and Enter or Space on a focused button or link (which presses it). Letters and
 * Backspace still reach the game from a focused button, such as the "?" button after How to play closes.
 */
export function keyBelongsToFocusedControl(event: KeyboardEvent): boolean {
  if (typeof document !== "undefined" && document.querySelector("dialog:modal") !== null) return true;
  if (!(event.target instanceof Element)) return false;
  if (event.target.closest("dialog") !== null) return true;
  if (event.target.closest("input, textarea, select")) return true;
  return (event.key === "Enter" || event.key === " ") && event.target.closest("button, a") !== null;
}

export interface PhysicalKeyboardHandlers {
  /** A letter key, as a lowercase letter a–z. Without it, letters are left to the browser. */
  onLetter?: (letter: string) => void;
  /** Backspace. Without it, Backspace is left to the browser. */
  onBackspace?: () => void;
  /** Enter. Without it, Enter is left to the browser. */
  onEnter?: () => void;
  /** Delete, for games where it removes a letter too. Without it, Delete is left to the browser. */
  onDelete?: () => void;
  /**
   * Any other keys the game takes, by `KeyboardEvent.key`, such as "+" for Target's operators or "x" for Sum Strike's
   * mode. They're checked first, so naming a letter here takes only that letter.
   */
  otherKeys?: Readonly<Record<string, () => void>>;
}

/**
 * Lets players play on a physical keyboard: letters, Backspace (and Delete, if the game takes it), Enter and any other
 * keys the game names. Keys with Ctrl, Cmd or Alt, and keys that belong to the focused control, are left alone. Keys
 * the game takes don't also reach the browser. While `enabled` is false (for example once the game is finished), the
 * game takes no keys.
 */
export function usePhysicalKeyboard(handlers: PhysicalKeyboardHandlers, { enabled = true } = {}) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!enabled || event.ctrlKey || event.metaKey || event.altKey || keyBelongsToFocusedControl(event)) return;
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
  const { onLetter, otherKeys } = handlers;
  if (otherKeys && Object.hasOwn(otherKeys, key)) return otherKeys[key];
  if (/^[a-z]$/i.test(key)) return onLetter && (() => onLetter(key.toLowerCase()));
  if (key === "Backspace") return handlers.onBackspace;
  if (key === "Delete") return handlers.onDelete;
  if (key === "Enter") return handlers.onEnter;
  return undefined;
}
