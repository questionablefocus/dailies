/**
 * Applies D1 migrations to every database bound in wrangler.jsonc.
 *
 *   node scripts/apply-d1-migrations.ts local|production
 */
import { execFileSync } from "node:child_process";

import { unstable_readConfig } from "wrangler";

type MigrationTarget = "local" | "production";

const WRANGLER_CONFIG_PATH = "wrangler.jsonc";

function parseTarget(argument: string | undefined): MigrationTarget {
  if (argument === "local" || argument === "production") return argument;
  throw new Error(`Usage: node scripts/apply-d1-migrations.ts local|production (got "${argument}")`);
}

function applyMigrations(target: MigrationTarget) {
  const config = unstable_readConfig({ config: WRANGLER_CONFIG_PATH }, { hideWarnings: true });
  const locationFlag = target === "local" ? "--local" : "--remote";

  for (const { binding } of config.d1_databases) {
    execFileSync("wrangler", ["d1", "migrations", "apply", binding, locationFlag, "--config", WRANGLER_CONFIG_PATH], {
      stdio: "inherit",
    });
  }
}

applyMigrations(parseTarget(process.argv[2]));
