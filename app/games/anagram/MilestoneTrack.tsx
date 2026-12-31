import { pluralise } from "~/components/numbers";

import { milestoneProgress, milestoneThresholds } from "../../../games/anagram/milestones";

interface MilestoneTrackProps {
  maxScore: number;
  score: number;
}

/** Score, current milestone, every milestone as a step on a track, and the points needed for the next. */
export function MilestoneTrack({ maxScore, score }: MilestoneTrackProps) {
  const { current, next, pointsToNext } = milestoneProgress(maxScore, score);
  const thresholds = milestoneThresholds(maxScore);

  return (
    <section aria-label="Progress" className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{current.name}</h2>
        <p className="text-stone-700">
          Score <span className="text-lg font-semibold tabular-nums">{score}</span>
        </p>
      </div>
      <ol aria-label="Milestones" className="flex items-center">
        {thresholds.map((threshold, index) => {
          const reached = score >= threshold.points;
          return (
            <li
              key={threshold.id}
              aria-current={threshold.id === current.id ? "step" : undefined}
              className="flex flex-1 items-center last:flex-none"
            >
              <span
                title={`${threshold.name}: ${threshold.points} points`}
                className={`size-3.5 shrink-0 rounded-full border-2 ${
                  reached ? "border-amber-500 bg-amber-400" : "border-stone-300 bg-white"
                } ${threshold.id === current.id ? "ring-2 ring-amber-300 ring-offset-1" : ""}`}
              />
              <span className="sr-only">
                {threshold.name}, {threshold.points} points{reached ? ", reached" : ""}
              </span>
              {index < thresholds.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-1 flex-1 ${score >= thresholds[index + 1]!.points ? "bg-amber-400" : "bg-stone-200"}`}
                />
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-stone-600">
        {next ? `${pluralise(pointsToNext, "point")} to ${next.name}` : "You found every word!"}
      </p>
    </section>
  );
}
