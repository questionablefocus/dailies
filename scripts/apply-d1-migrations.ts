/**
 * Applies D1 migrations to every database bound in wrangler.jsonc.
 *
 *   node scripts/apply-d1-migrations.ts local|production
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { unstable_readConfig } from "wrangler";

type MigrationTarget = "local" | "production";

const WRANGLER_CONFIG_PATH = "wrangler.jsonc";

function resolveWranglerBin(): string {
  const binName = process.platform === "win32" ? "wrangler.cmd" : "wrangler";
  const localBin = join(import.meta.dirname, "..", "node_modules", ".bin", binName);
  return existsSync(localBin) ? localBin : "wrangler";
}

function parseTarget(argument: string | undefined): MigrationTarget {
  if (argument === "local" || argument === "production") return argument;
  console.error(`Usage: node scripts/apply-d1-migrations.ts local|production (got "${argument ?? ""}")`);
  process.exit(2);
}

function applyMigrations(target: MigrationTarget) {
  const config = unstable_readConfig({ config: WRANGLER_CONFIG_PATH }, { hideWarnings: true });
  if (config.d1_databases.length === 0) {
    throw new Error(`No d1_databases configured in ${WRANGLER_CONFIG_PATH}`);
  }
  const locationFlag = target === "local" ? "--local" : "--remote";
  const wranglerBin = resolveWranglerBin();

  for (const { binding } of config.d1_databases) {
    execFileSync(wranglerBin, ["d1", "migrations", "apply", binding, locationFlag, "--config", WRANGLER_CONFIG_PATH], {
      stdio: "inherit",
    });
  }
}

applyMigrations(parseTarget(process.argv[2]));
