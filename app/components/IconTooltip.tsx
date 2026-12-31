import { type FocusEvent, type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

/** Where the tooltip sits against its control: below or above it, and centred on it or lined up with its end edge. */
export interface TooltipPlacement {
  side?: "below" | "above";
  align?: "center" | "end";
}

/** How long a mouse rests on a control before its tooltip shows, so pointing past it (or typing with it) shows nothing. */
const HOVER_DELAY_MS = 400;

const SIDE_CLASSES = { below: "top-full pt-1", above: "bottom-full pb-1" } as const;
const ALIGN_CLASSES = { center: "left-1/2 -translate-x-1/2", end: "right-0" } as const;

/**
 * A tooltip for a control whose only visible content is an icon. Its text is the control's accessible name: put
 * `labelledBy` in the control's `aria-labelledby`, the `hoverArea` handlers and `relative` on the control, and
 * `tooltip` inside it, so the pointer can move onto the tooltip without it vanishing.
 *
 * It shows while a mouse rests on the control or while the control has keyboard focus (`:focus-visible`), and never on
 * touch, so tapping a key quickly never brings one up. Escape hides it without moving the pointer or focus, until the
 * next hover or focus (WCAG 2.2 SC 1.4.13).
 */
export function useIconTooltip(text: string, { side = "below", align = "center" }: TooltipPlacement = {}) {
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = (hovered || focused) && !dismissed;

  useEffect(() => {
    if (!shown) return;
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDismissed(true);
    };
    document.addEventListener("keydown", dismissOnEscape);
    return () => document.removeEventListener("keydown", dismissOnEscape);
  }, [shown]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const hoverArea = {
    onPointerEnter(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => {
        setDismissed(false);
        setHovered(true);
      }, HOVER_DELAY_MS);
    },
    onPointerLeave(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      clearTimeout(hoverTimer.current);
      setHovered(false);
    },
    onFocus(event: FocusEvent<HTMLElement>) {
      if (!event.target.matches(":focus-visible")) return;
      setDismissed(false);
      setFocused(true);
    },
    onBlur() {
      setFocused(false);
    },
  };

  const tooltip: ReactNode = (
    <span
      role="tooltip"
      id={id}
      className={`absolute z-20 ${SIDE_CLASSES[side]} ${ALIGN_CLASSES[align]} ${shown ? "block" : "hidden"}`}
    >
      <span className="block rounded-md bg-stone-800 px-2 py-1 text-xs font-medium whitespace-nowrap text-white normal-case shadow-md">
        {text}
      </span>
    </span>
  );

  return { labelledBy: id, hoverArea, tooltip };
}
