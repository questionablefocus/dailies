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
