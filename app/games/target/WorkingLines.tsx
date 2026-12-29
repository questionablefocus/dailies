import type { TryRecord } from "../../../games/target/steps";
import { lineOf } from "./working";

/** A try's steps written out, one per line, such as "100 × 8 = 800". Nothing before the first step. */
export function WorkingLines({ label, record }: { label: string; record: TryRecord }) {
  if (record.steps.length === 0) return null;
  return (
    <ol aria-label={label} className="space-y-1 text-center text-lg tabular-nums">
      {record.steps.map((stepRecord) => (
        <li key={stepRecord.made.id}>{lineOf(stepRecord)}</li>
      ))}
    </ol>
  );
}
