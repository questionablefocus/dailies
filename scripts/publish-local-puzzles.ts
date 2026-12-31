/**
 * Publishes puzzles to the local D1 database the same way production does: runs the Worker's scheduled handler
 * once per game for each day from `--from` (default today) to today, the runs it takes to publish each game's next
 * day, then again until today's window (the day before through 14 days ahead) is full, since each run publishes one
 * puzzle. Safe to re-run. Exits
 * non-zero if any run fails, for example when PUZZLE_SEED_SECRET is missing.
 *
 *   pnpm puzzles:publish:local                     # yesterday (UTC) through 14 days ahead
 *   pnpm puzzles:publish:local --from 2026-12-28   # also backfill from a past date, e.g. to try the archive
 *   pnpm puzzles:publish:local --url http://localhost:4180   # use a Worker that is already running
 *
 * Without --url it builds the Worker and runs it with `wrangler dev`, which reads the secret from .dev.vars.
 */
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";

import { games } from "../games/catalog";
import { type CalendarDate, datesBetween, isCalendarDate, toCalendarDate } from "../server/shared/calendar-date";
import { RUNS_TO_FILL_WINDOW } from "../server/shared/publishing-pace";

const LOCAL_WORKER_PORT = 8797;
const STARTUP_TIMEOUT_MS = 30_000;

function readOptions(today: CalendarDate): { from: CalendarDate; url: string | undefined } {
  const { values } = parseArgs({ options: { from: { type: "string" }, url: { type: "string" } } });
  const from = values.from ?? today;
  if (!isCalendarDate(from) || from > today) {
    console.error(`--from must be a date up to today, got "${from}"`);
    process.exit(2);
  }
  return { from, url: values.url };
}

async function waitUntilServing(baseUrl: string) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop -- polling until the Worker is up
    const healthy = await fetch(`${baseUrl}/api/health`).then(
      (response) => response.ok,
      () => false,
    );
    if (healthy) return;
    // oxlint-disable-next-line no-await-in-loop -- polling until the Worker is up
    await sleep(500);
  }
  throw new Error(`The Worker did not start at ${baseUrl}`);
}

/** Runs the scheduled handler as the Cron Trigger would on each day. A run responds 500 if the handler throws. */
async function publishThrough(baseUrl: string, days: CalendarDate[]) {
  for (const day of days) {
    // oxlint-disable-next-line no-await-in-loop -- runs publish in order, each against the puzzles before
    const response = await fetch(`${baseUrl}/cdn-cgi/local/scheduled?time=${Date.parse(`${day}T00:00:00Z`)}`);
    if (!response.ok) throw new Error(`Publishing failed for ${day}; see the Worker's log.`);
  }
}

async function publishWithLocalWorker(days: CalendarDate[]) {
  execFileSync("pnpm", ["build"], { stdio: "inherit" });
  const wranglerDevArgs = [
    "dev",
    "--config",
    "build/server/wrangler.json",
    "--persist-to",
    ".wrangler/state",
    "--port",
    String(LOCAL_WORKER_PORT),
  ];
  const worker = spawn("wrangler", wranglerDevArgs, { stdio: "inherit" });
  try {
    const baseUrl = `http://localhost:${LOCAL_WORKER_PORT}`;
    await waitUntilServing(baseUrl);
    await publishThrough(baseUrl, days);
  } finally {
    worker.kill();
  }
}

const today = toCalendarDate(new Date());
const { from, url } = readOptions(today);
const runDays = [
  ...datesBetween(from, today).flatMap((day) => Array<CalendarDate>(games.length).fill(day)),
  ...Array<CalendarDate>(RUNS_TO_FILL_WINDOW).fill(today),
];
await (url ? publishThrough(url, runDays) : publishWithLocalWorker(runDays));
