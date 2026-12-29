import { readFileSync } from "node:fs";
import { join } from "node:path";

import { readTargetPool, type TargetPool } from "../target/pool";

/** The committed Target puzzle pool, built by `pnpm puzzles:build-target-pool`. */
export const TARGET_POOL_FILE = join(import.meta.dirname, "..", "..", "data", "target", "pool.txt");

export function loadTargetPool(): TargetPool {
  return readTargetPool(readFileSync(TARGET_POOL_FILE, "utf8"));
}
