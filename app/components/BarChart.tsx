export interface Bar {
  label: string;
  value: number;
  /** Tailwind classes for the bar's colour. */
  colour: string;
  /** True for the bar the player's own result falls in: labelled "· you" and drawn in `yoursColour`. */
  yours?: boolean;
}

interface BarChartProps {
  bars: readonly Bar[];
  /** The value a full-width bar stands for; the largest value by default. */
  max?: number;
  label: string;
  /** Tailwind classes for the player's own bar, if one is marked `yours`. */
  yoursColour?: string;
}

/**
 * Horizontal bars, each as wide as its share of `max` (the largest value by default). Bars never shrink below
 * their printed value, so a zero still reads as "0". The player's own bar, if any, says so in words as well as colour.
 */
export function BarChart({ bars, max, label, yoursColour }: BarChartProps) {
  const scale = Math.max(1, max ?? Math.max(...bars.map((bar) => bar.value)));
  return (
    <dl aria-label={label} className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-sm">
      {bars.map((bar) => (
        <div key={bar.label} className="contents">
          <dt className="text-right font-medium text-stone-700">{bar.yours ? `${bar.label} · you` : bar.label}</dt>
          <dd>
            <span
              className={`inline-block min-w-7 rounded-sm px-2 py-0.5 text-right font-semibold tabular-nums ${
                bar.yours && yoursColour ? yoursColour : bar.colour
              }`}
              style={{ width: `${Math.min(100, (bar.value / scale) * 100)}%` }}
            >
              {bar.value}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
