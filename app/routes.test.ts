import type { RouteConfigEntry } from "@react-router/dev/routes";
import { describe, expect, it } from "vitest";

import routes from "./routes";

/** Each route module's source, by its file as `routes.ts` names it. */
const routeSources: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>("./routes/*.tsx", { query: "?raw", import: "default", eager: true })).map(
    ([path, source]) => [path.replace(/^\.\//, ""), source],
  ),
);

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

  it("have every Friends page with a loader skip reloading after its own changes", () => {
    const pagesWithLoaders = flatten(routes)
      .filter(({ ancestors }) => ancestors.includes(FRIENDS_GUARD))
      .map(({ file }) => ({ file, source: routeSources[file] ?? "" }))
      .filter(({ source }) => /export (async )?function loader\b/.test(source));

    expect(pagesWithLoaders.length).toBeGreaterThan(0);
    expect(
      pagesWithLoaders.filter(
        ({ source }) => !source.includes("export const shouldRevalidate = noReloadAfterAChange;"),
      ),
    ).toEqual([]);
  });
});
