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
 * The end-to-end tests' sign-in, through the fake auth service in E2E_AUTH_ISSUER (set by playwright.config.ts), on
 * localhost only. Both settings go in the build's vars: a `vite preview` build gets only required secrets from
 * .dev.vars, and those win over vars, so the client secret stops being required there.
 */
function withEndToEndSignIn(config: WorkerConfig): void {
  const issuer = process.env.E2E_AUTH_ISSUER;
  if (!issuer) return;
  if (URL.parse(issuer)?.hostname !== "localhost") throw new Error("E2E_AUTH_ISSUER must be on localhost");
  const clientSecret = process.env.E2E_DAILIES_CLIENT_SECRET;
  if (!clientSecret) throw new Error("E2E_AUTH_ISSUER needs E2E_DAILIES_CLIENT_SECRET too");
  withoutRequiredSecret(config, "DAILIES_CLIENT_SECRET");
  config.vars = { ...config.vars, AUTH_ISSUER: issuer, DAILIES_CLIENT_SECRET: clientSecret };
}

function withoutRequiredSecret(config: WorkerConfig, name: string): void {
  if (!config.secrets?.required) return;
  config.secrets.required = config.secrets.required.filter((required) => required !== name);
}

export default defineConfig({
  define: {
    "import.meta.env.APP_COMMIT_SHA": JSON.stringify(commitShaBeingBuilt()),
  },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" }, config: withEndToEndSignIn }), tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
