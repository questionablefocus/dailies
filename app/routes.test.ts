import type { RouteConfigEntry } from "@react-router/dev/routes";
import { describe, expect, it, vi } from "vitest";

import { noReloadAfterAChange } from "./friends/no-reload-after-a-change";
import routes from "./routes";

// Route modules read the Worker's bindings only when they answer a request, so importing them here needs none.
vi.mock("cloudflare:workers", () => ({ env: {} }));

/** Each route module, loaded on demand, by its file as `routes.ts` names it. */
const routeModules: Record<string, () => Promise<Record<string, unknown>>> = Object.fromEntries(
  Object.entries(import.meta.glob<Record<string, unknown>>("./routes/*.tsx")).map(([path, load]) => [
    path.replace(/^\.\//, ""),
    load,
  ]),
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

  it("have every Friends page with a loader skip reloading after its own changes", async () => {
    const friendsPages = await Promise.all(
      flatten(routes)
        .filter(({ ancestors }) => ancestors.includes(FRIENDS_GUARD))
        .map(async ({ file }) => ({ file, module: await routeModules[file]!() })),
    );
    const pagesWithLoaders = friendsPages.filter(({ module }) => "loader" in module);

    expect(pagesWithLoaders.length).toBeGreaterThan(0);
    expect(
      pagesWithLoaders.filter(({ module }) => module.shouldRevalidate !== noReloadAfterAChange).map(({ file }) => file),
    ).toEqual([]);
  });
});
