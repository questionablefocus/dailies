import { describe, expect, it } from "vitest";

import routes from "../app/routes";
import { games } from "../games/catalog";

describe("the app's routes", () => {
  it("leave every game's slug to the game pages: no static top-level path is a game's slug", () => {
    const staticTopLevelSegments = routes.flatMap((route) => {
      const firstSegment = route.path?.split("/")[0];
      return firstSegment && !firstSegment.startsWith(":") ? [firstSegment.toLowerCase()] : [];
    });

    expect(staticTopLevelSegments).toContain("stats");
    expect(games.map((game) => game.slug).filter((slug) => staticTopLevelSegments.includes(slug))).toEqual([]);
  });
});
