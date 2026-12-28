import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, vi } from "vitest";

/** Worker tests run at a fixed instant, well after every game's first puzzle, so dates in them are predictable. */
export const TEST_NOW = new Date("2027-03-10T12:00:00Z");

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

beforeEach(() => {
  vi.useFakeTimers({ now: TEST_NOW, toFake: ["Date"] });
});

afterEach(async () => {
  vi.useRealTimers();
  await env.DB.batch(["plays", "puzzles", "players"].map((table) => env.DB.prepare(`DELETE FROM ${table}`)));
});
