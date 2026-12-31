import { type FocusEvent, useEffect, useRef } from "react";

import { GameButton } from "~/components/GameButton";

import type { TryRecord } from "../../../games/target/steps";

/**
 * The numbers still to use, in the rules' order (unused starting numbers, then results), as tiles to tap. The picked
 * one is filled, and the newest result is outlined.
 */
export function NumberTiles({
  record,
  picked,
  disabled,
  onPick,
}: {
  record: TryRecord;
  picked: number | undefined;
  disabled?: boolean;
  onPick: (id: number) => void;
}) {
  const newest = record.steps.at(-1)?.made.id;
  const tiles = useFocusKeptInTiles(newest);
  return (
    <ul ref={tiles.ref} aria-label="Numbers" className="grid grid-cols-3 gap-3">
      {record.tryInPlay.available.map((number) => (
        <li key={number.id}>
          <GameButton
            data-number-id={number.id}
            aria-pressed={picked === number.id}
            disabled={disabled}
            onClick={() => onPick(number.id)}
            onFocus={tiles.onTileFocus}
            onBlur={tiles.onTileBlur}
            className={`h-16 w-20 rounded-lg text-2xl font-bold tabular-nums shadow-sm disabled:opacity-60 ${tileStyle(
              picked === number.id,
              newest === number.id,
            )}`}
          >
            {number.value}
          </GameButton>
        </li>
      ))}
    </ul>
  );
}

/**
 * A keyboard user presses tiles that then disappear, as two numbers become one. When focus was on a tile and is lost
 * that way, it moves to the newest result's tile, or the first tile when there is none. Focus moving anywhere else
 * leaves it alone. Tiles only disappear when the newest result changes (a step, Undo or Reset).
 */
function useFocusKeptInTiles(newest: number | undefined) {
  const ref = useRef<HTMLUListElement>(null);
  const hadFocus = useRef(false);

  useEffect(() => {
    const list = ref.current;
    const focusLost = document.activeElement === null || document.activeElement === document.body;
    if (!list || !hadFocus.current || !focusLost) return;
    const newestTile = list.querySelector<HTMLButtonElement>(`[data-number-id="${newest}"]`);
    (newestTile ?? list.querySelector<HTMLButtonElement>("button"))?.focus();
  }, [newest]);

  return {
    ref,
    onTileFocus: () => {
      hadFocus.current = true;
    },
    /** Clicking empty space blurs a still-connected tile (clearing the flag); a removed tile isn't connected. */
    onTileBlur: (event: FocusEvent<HTMLButtonElement>) => {
      const movedTo = event.relatedTarget;
      if (movedTo === null) {
        if (event.currentTarget.isConnected) hadFocus.current = false;
        return;
      }
      if (!ref.current?.contains(movedTo)) hadFocus.current = false;
    },
  };
}

function tileStyle(isPicked: boolean, isNewest: boolean): string {
  if (isPicked) return "bg-indigo-700 text-white";
  if (isNewest) return "border-2 border-indigo-700 bg-white text-indigo-900";
  return "bg-indigo-100 text-indigo-950";
}
