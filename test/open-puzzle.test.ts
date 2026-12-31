import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { createAccess, nobodyHasTheArchive } from "../server/access/access";
import { openPuzzle } from "../server/open-puzzle";
import { createPuzzleCatalog } from "../server/puzzles/puzzle-catalog";
import { daysFromToday, publishFixturePuzzle } from "./support";

/**
 * Until the paywall every player has the archive, so no request reaches a locked puzzle (PLAN.md §1.8). This keeps the
 * locked path working for then, when the paywall's lookup says a player hasn't paid.
 */
describe("opening a puzzle older than the free week, for a player without the archive", () => {
  it("is refused as locked", async () => {
    const lockedDate = daysFromToday(-7);
    await publishFixturePuzzle("word-guess", lockedDate);
    const services = { access: createAccess(nobodyHasTheArchive), puzzles: createPuzzleCatalog(env.DB) };

    const opened = await openPuzzle(services, {
      game: "word-guess",
      date: lockedDate,
      playerId: "01JPLAYER0000000000000000",
      playerToday: daysFromToday(0),
    });

    expect(opened).toEqual({ opened: false, reason: "locked" });
  });
});
