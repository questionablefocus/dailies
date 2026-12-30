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
 * Signing in locally: with LOCAL_AUTH_ISSUER set to an auth service on localhost (the end-to-end tests' fake one, or
 * the auth repo's dev server) and DAILIES_CLIENT_SECRET to the secret it has for Dailies, the build gets both as vars.
 * (As a secret, wrangler would only read it from .dev.vars when that file exists, and only if `secrets.required` listed
 * it, which it can't before signing in goes live.) Production builds never set them.
 */
function withLocalSignIn(config: WorkerConfig): void {
  const issuer = process.env.LOCAL_AUTH_ISSUER;
  if (!issuer) return;
  if (new URL(issuer).hostname !== "localhost") throw new Error("LOCAL_AUTH_ISSUER must be an origin on localhost");
  const clientSecret = process.env.DAILIES_CLIENT_SECRET;
  if (!clientSecret) throw new Error("LOCAL_AUTH_ISSUER needs DAILIES_CLIENT_SECRET too");
  config.vars = { ...config.vars, AUTH_ISSUER: issuer, DAILIES_CLIENT_SECRET: clientSecret };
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
