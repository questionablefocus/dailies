import type { RouteConfigEntry } from "@react-router/dev/routes";
import { describe, expect, it } from "vitest";

import routes from "./routes";

const FRIENDS_GUARD = "routes/friends-layout.tsx";

/** Every route with its whole path and the files of the routes it sits under. */
function flatten(entries: RouteConfigEntry[], parentPath = "", ancestors: string[] = []) {
  return entries.flatMap((entry): { path: string; file: string; ancestors: string[] }[] => {
    // React Router matches paths without their leading slash and whatever their case.
    const ownPath = (entry.path ?? "").replace(/^\/+/, "").toLowerCase();
    const path = [parentPath, ownPath].filter(Boolean).join("/");
    return [{ path, file: entry.file, ancestors }, ...flatten(entry.children ?? [], path, [...ancestors, entry.file])];
  });
}

describe("the app's routes", () => {
  it("put every Friends page under the Friends guard, so each one's loader and action are guarded", () => {
    const friendsPages = flatten(routes).filter(
      ({ path, file }) => (path === "friends" || path.startsWith("friends/")) && file !== FRIENDS_GUARD,
    );

    expect(friendsPages.length).toBeGreaterThan(0);
    expect(friendsPages.filter(({ ancestors }) => !ancestors.includes(FRIENDS_GUARD))).toEqual([]);
  });
});
