/**
 * Publishes puzzles to the local D1 database the same way production does: runs the Worker's scheduled handler once
 * per game for each day from `--from` (default today) to today, the runs it takes to publish each game's next day,
 * then again until today's window (the day before through 14 days ahead) is full, since each run publishes one
 * puzzle. Safe to re-run. Exits non-zero if any run fails, for example when PUZZLE_SEED_SECRET is missing.
 *
 *   pnpm puzzles:publish:local                     # yesterday (UTC) through 14 days ahead
 *   pnpm puzzles:publish:local --from 2026-12-28   # also backfill from a past date, e.g. to try the archive
 *   pnpm puzzles:publish:local --port 8798         # run the local Worker on another port (or set LOCAL_WORKER_PORT)
 *   pnpm puzzles:publish:local --url http://localhost:4180   # use a Worker that is already running
 *
 * Without --url it builds the Worker and runs it with `wrangler dev`, which reads the secret from .dev.vars.
 */
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";

import { games } from "../games/catalog";
import { type CalendarDate, datesBetween, isCalendarDate, toCalendarDate } from "../server/shared/calendar-date";
import { RUNS_TO_FILL_WINDOW } from "../server/shared/publishing-pace";

const DEFAULT_LOCAL_WORKER_PORT = 8797;
const STARTUP_TIMEOUT_MS = 30_000;
const SHUTDOWN_TIMEOUT_MS = 5_000;

const USAGE = "Usage: pnpm puzzles:publish:local [--from YYYY-MM-DD] [--port <port>] [--url <http://host:port>]";

function resolveWranglerBin(): string {
  const binName = process.platform === "win32" ? "wrangler.cmd" : "wrangler";
  const localBin = join(import.meta.dirname, "..", "node_modules", ".bin", binName);
  return existsSync(localBin) ? localBin : "wrangler";
}

function parsePort(raw: string | undefined): number {
  const port = Number(raw ?? process.env.LOCAL_WORKER_PORT ?? DEFAULT_LOCAL_WORKER_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    console.error(
      `--port / LOCAL_WORKER_PORT must be an integer from 1 to 65535, got "${raw ?? process.env.LOCAL_WORKER_PORT}"`,
    );
    console.error(USAGE);
    process.exit(2);
  }
  return port;
}

function readOptions(today: CalendarDate): { from: CalendarDate; port: number; url: string | undefined } {
  let values: { from?: string; port?: string; url?: string };
  try {
    ({ values } = parseArgs({
      options: {
        from: { type: "string" },
        port: { type: "string" },
        url: { type: "string" },
      },
    }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    process.exit(2);
  }
  const from = values.from ?? today;
  if (!isCalendarDate(from) || from > today) {
    console.error(`--from must be a date up to today, got "${from}"`);
    console.error(USAGE);
    process.exit(2);
  }
  const url = values.url?.replace(/\/+$/, "");
  return { from, port: parsePort(values.port), url };
}

async function waitUntilServing(baseUrl: string, worker: ChildProcess) {
  if (worker.exitCode !== null || worker.signalCode !== null) {
    throw new Error(
      `wrangler dev exited before serving (${worker.signalCode ? `signal ${worker.signalCode}` : `exit code ${worker.exitCode}`})`,
    );
  }
  let exitError: Error | undefined;
  const controller = new AbortController();
  const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
    exitError = new Error(`wrangler dev exited before serving (${signal ? `signal ${signal}` : `exit code ${code}`})`);
    controller.abort();
  };
  const onError = (error: Error) => {
    exitError = new Error(`Failed to start wrangler dev: ${error.message}`, { cause: error });
    controller.abort();
  };
  worker.once("exit", onExit);
  worker.once("error", onError);
  try {
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (exitError) throw exitError;
      // oxlint-disable-next-line no-await-in-loop -- polling until the Worker is up
      const healthy = await fetch(`${baseUrl}/api/health`, { signal: controller.signal }).then(
        (response) => response.ok,
        () => false,
      );
      if (exitError) throw exitError;
      if (healthy) return;
      // oxlint-disable-next-line no-await-in-loop -- polling until the Worker is up
      await sleep(500, undefined, { signal: controller.signal }).catch(() => {});
    }
    if (exitError) throw exitError;
    throw new Error(`The Worker did not start at ${baseUrl}`);
  } finally {
    worker.off("exit", onExit);
    worker.off("error", onError);
  }
}

async function stopWorker(worker: ChildProcess) {
  if (worker.exitCode !== null || worker.signalCode !== null) return;
  const exited = new Promise<void>((resolve) => {
    worker.once("exit", () => resolve());
    worker.once("error", () => resolve());
  });
  worker.kill("SIGTERM");
  const timeout = setTimeout(() => {
    if (worker.exitCode === null && worker.signalCode === null) worker.kill("SIGKILL");
  }, SHUTDOWN_TIMEOUT_MS);
  timeout.unref();
  try {
    await exited;
  } finally {
    clearTimeout(timeout);
  }
}

/** Runs the scheduled handler as the Cron Trigger would on each day. A run responds 500 if the handler throws. */
async function publishThrough(baseUrl: string, days: CalendarDate[]) {
  for (const day of days) {
    // oxlint-disable-next-line no-await-in-loop -- runs publish in order, each against the puzzles before
    const response = await fetch(`${baseUrl}/cdn-cgi/local/scheduled?time=${Date.parse(`${day}T00:00:00Z`)}`);
    if (!response.ok) {
      // oxlint-disable-next-line no-await-in-loop -- reading failure body only on error
      const body = await response.text().catch(() => "");
      const detail = body.trim();
      throw new Error(
        `Publishing failed for ${day} (HTTP ${response.status})${detail ? `: ${detail}` : "; see the Worker's log."}`,
      );
    }
  }
}

async function publishWithLocalWorker(days: CalendarDate[], port: number) {
  execFileSync("pnpm", ["build"], { stdio: "inherit" });
  const wranglerDevArgs = [
    "dev",
    "--config",
    "build/server/wrangler.json",
    "--persist-to",
    ".wrangler/state",
    "--port",
    String(port),
  ];
  const worker = spawn(resolveWranglerBin(), wranglerDevArgs, { stdio: "inherit" });
  try {
    const baseUrl = `http://localhost:${port}`;
    await waitUntilServing(baseUrl, worker);
    await publishThrough(baseUrl, days);
  } finally {
    await stopWorker(worker);
  }
}

const today = toCalendarDate(new Date());
const { from, port, url } = readOptions(today);
const runDays = [
  ...datesBetween(from, today).flatMap((day) => Array<CalendarDate>(games.length).fill(day)),
  ...Array<CalendarDate>(RUNS_TO_FILL_WINDOW).fill(today),
];
await (url ? publishThrough(url, runDays) : publishWithLocalWorker(runDays, port));
