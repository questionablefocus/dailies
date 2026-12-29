import { createPuzzleSeeder } from "../../generator/seeded-random";
import { createServices } from "../services";
import { toCalendarDate } from "../shared/calendar-date";
import { MAX_PUZZLES_PER_GAME_PER_RUN, publishingWindow } from "../shared/publishing-pace";
import type { PublishingRun } from "./puzzle-publishing";

/**
 * The Worker's Cron Trigger handler: publishes each game's earliest missing puzzles in the publishing window, at most
 * `MAX_PUZZLES_PER_GAME_PER_RUN` per game, so a run fits the Workers Free plan's CPU limit. Day to day each game needs
 * one new puzzle; an empty window fills up over a few hourly runs. A run with nothing missing only reads the
 * published dates.
 *
 * It throws when the seed secret is missing, a game fails or any puzzle is skipped, so the run shows as failed
 * in Cloudflare's cron history; the next hourly run tries again.
 */
export const publishPuzzlesOnSchedule: ExportedHandlerScheduledHandler<Env> = async (controller, env) => {
  const seeder = await createPuzzleSeeder(env.PUZZLE_SEED_SECRET);
  const today = toCalendarDate(new Date(controller.scheduledTime));
  const run = await createServices(env).publishing.publishMissing(
    publishingWindow(today),
    seeder,
    MAX_PUZZLES_PER_GAME_PER_RUN,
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
