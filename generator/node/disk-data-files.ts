import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { DataFiles } from "../data-files";

const dataDir = join(import.meta.dirname, "..", "..", "data");

/** Where a committed data file is on disk, from its path under `data/`, such as "target/pool.txt". */
export function dataFilePath(path: string): string {
  return join(dataDir, path);
}

/** The committed data files, read from disk by their path under `data/`. */
export const diskDataFiles: DataFiles = {
  read: (path) => readFile(dataFilePath(path), "utf8"),
};
