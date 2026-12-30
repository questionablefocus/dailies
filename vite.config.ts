import { execSync } from "node:child_process";

import { cloudflare, type WorkerConfig } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

/** CI sets APP_COMMIT_SHA (GITHUB_SHA is the merge commit on PRs and can't be overridden). Locally, use git, or "dev" outside a checkout. */
function commitShaBeingBuilt(): string {
  if (process.env.APP_COMMIT_SHA) return process.env.APP_COMMIT_SHA;
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "dev";
  }
}

/**
 * Sign-in's vars for a local build, from the environment: `vite preview` (the end-to-end tests) runs the built Worker
 * with only the secrets `secrets.required` lists from .dev.vars, so the empty `AUTH_ISSUER` and
 * `LOCAL_DAILIES_CLIENT_SECRET` in wrangler.jsonc would otherwise stay empty. Only for an auth service on localhost, so
 * a build for anywhere else never gets them.
 */
function withLocalSignIn(config: WorkerConfig): void {
  const issuer = process.env.AUTH_ISSUER;
  if (!issuer) return;
  if (URL.parse(issuer)?.hostname !== "localhost") throw new Error("A build's AUTH_ISSUER must be on localhost");
  config.vars = {
    ...config.vars,
    AUTH_ISSUER: issuer,
    LOCAL_DAILIES_CLIENT_SECRET: process.env.LOCAL_DAILIES_CLIENT_SECRET ?? "",
  };
}

export default defineConfig({
  define: {
    "import.meta.env.APP_COMMIT_SHA": JSON.stringify(commitShaBeingBuilt()),
  },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" }, config: withLocalSignIn }), tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
