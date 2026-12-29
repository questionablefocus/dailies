import type { ComponentProps } from "react";

/**
 * A button pressed mid-game (game keys, letter tiles, Share, How to play). Pressing it with a pointer doesn't move focus
 * to it, so a physical Enter afterwards goes to the game instead of pressing the button again: the other half of
 * `keyBelongsToFocusedControl`. Keyboard users still Tab to it and focus it as usual.
 */
export function GameButton(props: Omit<ComponentProps<"button">, "type" | "onPointerDown">) {
  return <button type="button" onPointerDown={keepFocusOffOnPointerDown} {...props} />;
}

function keepFocusOffOnPointerDown(event: { preventDefault(): void }): void {
  event.preventDefault();
}
