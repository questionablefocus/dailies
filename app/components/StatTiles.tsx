import { formatCount } from "../../games/counts";

/** Headline numbers as a row of tiles, the number above its label. */
export function StatTiles({ tiles }: { tiles: readonly (readonly [label: string, value: number])[] }) {
  return (
    <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
      {tiles.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse justify-end rounded-md bg-stone-100 p-2 text-center">
          <dt className="text-xs text-stone-600">{label}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{formatCount(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
