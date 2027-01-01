import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, vi } from "vitest";

import { TEST_NOW } from "./test-clock";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

beforeEach(() => {
  vi.useFakeTimers({ now: TEST_NOW, toFake: ["Date"] });
});

afterEach(async () => {
  vi.useRealTimers();
  await env.DB.batch(
    [
      "plays",
      "puzzles",
      "players",
      "puzzle_stats",
      "player_standings",
      "account_players",
      "friend_profiles",
      "retired_friend_codes",
      "follows",
      "blocks",
    ].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
  );
});
