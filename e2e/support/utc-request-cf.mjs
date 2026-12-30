// Writes the `request.cf` that the end-to-end tests' server gives every request, at the path given as the argument.
// Miniflare otherwise looks up the machine's own location (or falls back to Austin, Texas), and a first visit's date
// follows `request.cf.timezone`, so the tests would see a different "today" depending on where and when they run.
// Written fresh before each run because Miniflare refetches a cf.json older than 30 days.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const [path] = process.argv.slice(2);
if (!path) throw new Error("Usage: node e2e/support/utc-request-cf.mjs <path>");
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, JSON.stringify({ timezone: "UTC" }));
