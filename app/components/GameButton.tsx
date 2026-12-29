import type { ComponentProps } from "react";

import { keepFocusOffOnPointerDown } from "./physical-keyboard";

/**
 * A button pressed mid-game (game keys, letter tiles, Share, How to play). Pressing it with a pointer doesn't move focus
 * to it, so a physical Enter afterwards goes to the game instead of pressing the button again.
 */
export function GameButton(props: Omit<ComponentProps<"button">, "type" | "onPointerDown">) {
  return <button type="button" onPointerDown={keepFocusOffOnPointerDown} {...props} />;
}
