import { createPuzzleSeeder } from "../../generator/seeded-random";
import { createServices } from "../services";
import { addDays, toCalendarDate } from "../shared/calendar-date";
import type { PublishingRun } from "./puzzle-publishing";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/**
 * The Worker's Cron Trigger handler: publishes every game's missing puzzles from yesterday (UTC) through
 * `DAYS_AHEAD` days ahead. Yesterday in UTC is still today west of UTC, and players there must get its puzzle
 * even if the first run after a deploy happens after midnight UTC.
 *
 * It throws when the seed secret is missing, a game fails or any puzzle is skipped, so the run shows as failed
 * in Cloudflare's cron history; the next hourly run tries again.
 */
export const publishPuzzlesOnSchedule: ExportedHandlerScheduledHandler<Env> = async (controller, env) => {
  const seeder = await createPuzzleSeeder(env.PUZZLE_SEED_SECRET);
  const today = toCalendarDate(new Date(controller.scheduledTime));
  const run = await createServices(env).publishing.publishMissing(
    { from: addDays(today, -1), to: addDays(today, DAYS_AHEAD) },
    seeder,
  );
  const summary = logSummary(run);
  // The AggregateError's message is only the summary, so log each failed game's error, cause included.
  for (const error of run.errors) console.error(error);
  const skipped = run.outcomes.filter((outcome) => outcome.status === "skipped");
  // Generation is deterministic, so an invalid puzzle fails again every hour until the generator changes.
  if (run.errors.length > 0 || skipped.length > 0) throw new AggregateError(run.errors, summary);
};

/** Logs what the run did, every outcome included, and returns the one-line summary. */
function logSummary({ outcomes, errors }: PublishingRun): string {
  const published = outcomes.filter((outcome) => outcome.status === "published").length;
  const skipped = outcomes.length - published;
  const summary = `Published ${published} puzzles, skipped ${skipped}, ${errors.length} games failed`;
  console.log(summary, JSON.stringify(outcomes));
  return summary;
}
