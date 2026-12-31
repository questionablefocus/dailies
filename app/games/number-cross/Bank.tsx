import { GameButton } from "~/components/GameButton";

/**
 * The numbers to place, smallest first, one button per copy. A placed copy stays, marked used, so the bank never moves
 * under the player's finger; a number ruled out for the chosen square is crossed through (pressing it says so, at no
 * cost); the number picked before choosing a square is pressed.
 */
export function Bank({
  bank,
  picked,
  isRuledOutHere,
  onPick,
}: {
  bank: readonly { number: number; used: boolean }[];
  picked: number | undefined;
  isRuledOutHere: (number: number) => boolean;
  onPick: (number: number) => void;
}) {
  const firstUnusedIndex = (number: number) => bank.findIndex((entry) => entry.number === number && !entry.used);
  return (
    <fieldset aria-label="Numbers to place" className="flex max-w-sm flex-wrap justify-center gap-2">
      {bank.map(({ number, used }, index) => {
        const ruledOut = !used && isRuledOutHere(number);
        const pressed = picked === number && firstUnusedIndex(number) === index;
        return (
          <GameButton
            // oxlint-disable-next-line react/no-array-index-key -- the bank's copies never move
            key={index}
            aria-label={[String(number), used ? "used" : "", ruledOut ? "ruled out here" : ""]
              .filter(Boolean)
              .join(", ")}
            aria-pressed={used ? undefined : pressed}
            disabled={used}
            onClick={() => onPick(number)}
            className={`h-11 min-w-11 rounded-md border-2 px-2 text-lg font-semibold tabular-nums ${bankStyle({ used, ruledOut, pressed })}`}
          >
            {number}
          </GameButton>
        );
      })}
    </fieldset>
  );
}

function bankStyle({ used, ruledOut, pressed }: { used: boolean; ruledOut: boolean; pressed: boolean }): string {
  if (used) return "border-stone-200 bg-stone-100 text-stone-400";
  if (pressed) return "border-orange-700 bg-orange-700 text-white";
  if (ruledOut) return "border-stone-300 bg-white text-stone-500 line-through decoration-2";
  return "border-orange-300 bg-white text-stone-900";
}
