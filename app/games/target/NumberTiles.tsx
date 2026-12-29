import { GameButton } from "~/components/GameButton";

import type { TryRecord } from "../../../games/target/steps";

/**
 * The numbers still to use, in the rules' order (unused starting numbers, then results), as tiles to tap. The picked
 * one is filled, and the newest result is outlined.
 */
export function NumberTiles({
  record,
  picked,
  onPick,
}: {
  record: TryRecord;
  picked: number | undefined;
  onPick: (id: number) => void;
}) {
  const newest = record.steps.at(-1)?.made.id;
  return (
    <ul aria-label="Numbers" className="grid grid-cols-3 gap-3">
      {record.tryInPlay.available.map((number) => (
        <li key={number.id}>
          <GameButton
            aria-pressed={picked === number.id}
            onClick={() => onPick(number.id)}
            className={`h-16 w-20 rounded-lg text-2xl font-bold tabular-nums shadow-sm ${tileStyle(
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

function tileStyle(isPicked: boolean, isNewest: boolean): string {
  if (isPicked) return "bg-indigo-700 text-white";
  if (isNewest) return "border-2 border-indigo-700 bg-white text-indigo-900";
  return "bg-indigo-100 text-indigo-950";
}
