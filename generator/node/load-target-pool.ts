import { join } from "node:path";

import { readTargetPool, TARGET_POOL_PATH, type TargetPool } from "../target/pool";
import { diskDataFiles } from "./load-word-lists";

/** The committed Target puzzle pool on disk, built by `pnpm puzzles:build-target-pool`. */
export const TARGET_POOL_FILE = join(import.meta.dirname, "..", "..", "data", TARGET_POOL_PATH);

/** Reads the committed pool through the Node data files, as the Worker reads its bundled copy. */
export async function loadTargetPool(): Promise<TargetPool> {
  return readTargetPool(await diskDataFiles.read(TARGET_POOL_PATH));
}
