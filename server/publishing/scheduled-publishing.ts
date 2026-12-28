import { createPuzzleSeeder } from "../../generator/seeded-random";
import { createServices } from "../services";
import { addDays, toCalendarDate } from "../shared/calendar-date";
import type { PublishingOutcome } from "./puzzle-publishing";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/**
 * The Worker's Cron Trigger handler: publishes every game's missing puzzles from yesterday (UTC) through
 * `DAYS_AHEAD` days ahead. Yesterday in UTC is still today west of UTC, and players there must get its puzzle even
 * if the first run after a deploy happens after midnight UTC. It throws when the seed secret is missing or any puzzle was skipped, so the run shows as failed in
 * Cloudflare's cron history; the next hourly run tries again.
 */
export const publishPuzzlesOnSchedule: ExportedHandlerScheduledHandler<Env> = async (controller, env) => {
  const seeder = await createPuzzleSeeder(env.PUZZLE_SEED_SECRET);
  const today = toCalendarDate(new Date(controller.scheduledTime));
  const outcomes = await createServices(env).publishing.publishMissing(
    { from: addDays(today, -1), to: addDays(today, DAYS_AHEAD) },
    seeder,
  );
  logSummary(outcomes);
  const skipped = outcomes.filter((outcome) => outcome.status === "skipped");
  if (skipped.length > 0) {
    // Generation is deterministic, so an invalid puzzle fails again every hour until the generator changes.
    throw new Error(`${skipped.length} puzzles were not published: ${JSON.stringify(skipped)}`);
  }
};

function logSummary(outcomes: PublishingOutcome[]) {
  const published = outcomes.filter((outcome) => outcome.status === "published").length;
  console.log(`Published ${published} of ${outcomes.length} missing puzzles`, JSON.stringify(outcomes));
}
