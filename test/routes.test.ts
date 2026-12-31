import type { RouteConfigEntry } from "@react-router/dev/routes";
import { describe, expect, it } from "vitest";

import routes from "../app/routes";
import { games } from "../games/catalog";

describe("the app's routes", () => {
  it("leave every game's slug to the game pages: no static top-level path is a game's slug", () => {
    const staticTopLevelSegments = topLevelPaths(routes).flatMap((path) => {
      const firstSegment = path.split("/")[0];
      return firstSegment && !firstSegment.startsWith(":") ? [firstSegment.toLowerCase()] : [];
    });

    expect(staticTopLevelSegments).toEqual(expect.arrayContaining(["stats", "archive"]));
    expect(games.map((game) => game.slug).filter((slug) => staticTopLevelSegments.includes(slug))).toEqual([]);
  });
});

/** The paths of the top-level routes, looking through layout routes (which have no path of their own). */
function topLevelPaths(entries: readonly RouteConfigEntry[]): string[] {
  return entries.flatMap((entry) => (entry.path === undefined ? topLevelPaths(entry.children ?? []) : [entry.path]));
}
