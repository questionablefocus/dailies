export interface Bar {
  label: string;
  value: number;
  /** Tailwind classes for the bar's colour. */
  colour: string;
}

/**
 * Horizontal bars, each as wide as its share of `max` (the largest value by default). Bars never shrink below
 * their printed value, so a zero still reads as "0".
 */
export function BarChart({ bars, max, label }: { bars: readonly Bar[]; max?: number; label: string }) {
  const scale = Math.max(1, max ?? Math.max(...bars.map((bar) => bar.value)));
  return (
    <dl aria-label={label} className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-sm">
      {bars.map((bar) => (
        <div key={bar.label} className="contents">
          <dt className="text-right font-medium text-stone-700">{bar.label}</dt>
          <dd>
            <span
              className={`inline-block min-w-7 rounded-sm px-2 py-0.5 text-right font-semibold tabular-nums ${bar.colour}`}
              style={{ width: `${(bar.value / scale) * 100}%` }}
            >
              {bar.value}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
