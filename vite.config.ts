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
 * the auth repo's dev server), the build gets it as AUTH_ISSUER and reads DAILIES_CLIENT_SECRET from the environment or
 * .dev.vars, as it does PUZZLE_SEED_SECRET. Production builds never set it.
 */
function withLocalSignIn(config: WorkerConfig): void {
  const issuer = process.env.LOCAL_AUTH_ISSUER;
  if (!issuer) return;
  if (new URL(issuer).hostname !== "localhost") throw new Error("LOCAL_AUTH_ISSUER must be an origin on localhost");
  config.vars = { ...config.vars, AUTH_ISSUER: issuer };
  config.secrets = { ...config.secrets, required: [...(config.secrets?.required ?? []), "DAILIES_CLIENT_SECRET"] };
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
