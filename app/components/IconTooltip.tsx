import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

/**
 * Where the tooltip sits against its control: below it (centred, or lined up with its end edge) or beside it, before
 * its start edge. Pick one that covers no other control.
 */
export type TooltipPlacement = "below" | "below-end" | "start";

/** The tooltip is positioned against its control, so the control needs this class (`position: relative`). */
export const TOOLTIP_ANCHOR_CLASS = "relative";

/** How long a mouse rests on a control before its tooltip shows, so pointing past it or typing with it shows none. */
const HOVER_DELAY_MS = 400;

const PLACEMENT_CLASSES: Record<TooltipPlacement, string> = {
  below: "top-full left-1/2 -translate-x-1/2 pt-1",
  "below-end": "top-full right-0 pt-1",
  start: "top-1/2 right-full -translate-y-1/2 pr-1",
};

/**
 * A tooltip for a control whose only visible content is an icon. Spread `triggerProps` on the control, give it
 * `TOOLTIP_ANCHOR_CLASS`, and put `tooltip` inside it, so the pointer can move onto the tooltip without it vanishing.
 * Clicks on the tooltip never press the control.
 *
 * The tooltip's text names the control (`aria-labelledby`), unless `label` is given: a longer name that contains the
 * text (SC 2.5.3), such as "Account: <name>" for a tooltip showing the name.
 *
 * It shows while a mouse rests on the control or while the control has keyboard focus (`:focus-visible`), and never on
 * touch, so tapping a key quickly never brings one up. Escape hides it without moving the pointer or focus, until the
 * next hover or focus (WCAG 2.2 SC 1.4.13).
 */
export function useIconTooltip(
  text: string,
  { placement = "below", label }: { placement?: TooltipPlacement; label?: string } = {},
) {
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ignoringNextFocus = useRef(false);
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

  const triggerProps = {
    ...(label === undefined ? { "aria-labelledby": id } : { "aria-label": label }),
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
      const ignored = ignoringNextFocus.current;
      ignoringNextFocus.current = false;
      if (ignored || !event.target.matches(":focus-visible")) return;
      setDismissed(false);
      setFocused(true);
    },
    onBlur() {
      setFocused(false);
    },
  };

  const tooltip: ReactNode = (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- only swallows pointer clicks, so they never press the control; keys never reach the tooltip
    <span
      role="tooltip"
      id={id}
      onClick={swallowClick}
      className={`absolute z-10 cursor-default ${PLACEMENT_CLASSES[placement]} ${shown ? "block" : "hidden"}`}
    >
      <span className="block w-max max-w-[min(16rem,calc(100vw-2rem))] rounded-md bg-stone-800 px-2 py-1 text-left text-xs font-medium [overflow-wrap:anywhere] text-white normal-case shadow-md">
        {text}
      </span>
    </span>
  );

  /** For a control whose focus comes back by itself (a dialog closing): that focus doesn't bring the tooltip up. */
  function ignoreNextFocus() {
    ignoringNextFocus.current = true;
  }

  return { triggerProps, tooltip, ignoreNextFocus };
}

/** A click on the tooltip stays on the tooltip: it doesn't press the button, follow the link or open the menu. */
function swallowClick(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}
