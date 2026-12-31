import { createPuzzleSeeder } from "../../generator/seeded-random";
import { createServices } from "../services";
import { MAX_TRIES_PER_RUN, publishingWindow } from "../shared/publishing-pace";
import type { PublishingOutcome, PublishingRun } from "./puzzle-publishing";

type SkippedOutcome = Extract<PublishingOutcome, { status: "skipped" }>;

/**
 * The Worker's Cron Trigger handler: publishes the most needed missing puzzle in the publishing window, at the pace
 * `server/shared/publishing-pace.ts` sets out. A run with nothing missing only reads the published dates.
 *
 * It throws when the seed secret is missing, a game fails or any date is skipped, so the run shows as failed in
 * Cloudflare's cron history, even when a later date was published; the next hourly run tries again.
 */
export const publishPuzzlesOnSchedule: ExportedHandlerScheduledHandler<Env> = async (controller, env) => {
  const seeder = await createPuzzleSeeder(env.PUZZLE_SEED_SECRET);
  const window = publishingWindow(new Date(controller.scheduledTime));
  const run = await createServices(env).publishing.publishNextPuzzle(window, seeder, MAX_TRIES_PER_RUN);
  const summary = logSummary(run);
  const skipped = run.outcomes.filter((outcome): outcome is SkippedOutcome => outcome.status === "skipped");
  for (const outcome of skipped) console.error(skippedMessage(outcome));
  // The AggregateError's message is only the summary, so log each failed game's error, cause included.
  for (const error of run.errors) console.error(error);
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

function skippedMessage({ game, date, reasons }: SkippedOutcome): string {
  return `Skipped ${game} ${date}, to be tried again next run: ${reasons.join("; ")}`;
}
