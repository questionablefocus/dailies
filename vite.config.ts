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
 * The end-to-end tests' sign-in, from E2E_AUTH_ISSUER and E2E_DAILIES_CLIENT_SECRET (set by playwright.config.ts): a
 * `vite preview` build gets only the secrets `secrets.required` lists from .dev.vars, so the empty `AUTH_ISSUER` and
 * `LOCAL_DAILIES_CLIENT_SECRET` in wrangler.jsonc would otherwise stay empty. Names of their own, so no shell's
 * `AUTH_ISSUER` reaches a build, and only for an auth service on localhost.
 */
function withLocalSignIn(config: WorkerConfig): void {
  const issuer = process.env.E2E_AUTH_ISSUER;
  if (!issuer) return;
  if (URL.parse(issuer)?.hostname !== "localhost") throw new Error("E2E_AUTH_ISSUER must be on localhost");
  const clientSecret = process.env.E2E_DAILIES_CLIENT_SECRET;
  if (!clientSecret) throw new Error("E2E_AUTH_ISSUER needs E2E_DAILIES_CLIENT_SECRET too");
  config.vars = { ...config.vars, AUTH_ISSUER: issuer, LOCAL_DAILIES_CLIENT_SECRET: clientSecret };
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
