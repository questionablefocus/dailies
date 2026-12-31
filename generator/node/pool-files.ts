import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { dataFilePath } from "./load-word-lists";

/**
 * Writes a built pool to its path under `data/` and reports what was written: how many puzzles, how long the build
 * took, and the file's size raw and gzipped.
 */
export function writePoolFile(path: string, contents: string, { puzzles, game, startedAt }: PoolBuild) {
  writeFileSync(dataFilePath(path), contents);
  const seconds = (performance.now() - startedAt) / 1000;
  console.log(`Wrote ${puzzles} ${game} puzzles to data/${path} in ${seconds.toFixed(1)} s`);
  console.log(`Size: ${kilobytes(Buffer.byteLength(contents))} raw, ${kilobytes(gzipSync(contents).length)} gzipped`);
}

/** "value: how many" for each value, in sorted order, such as "3: 234, 4: 392". */
export function countsOf<T extends number | string>(values: readonly T[]): string {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .toSorted(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))
    .map(([value, count]) => `${value}: ${count}`)
    .join(", ");
}

function kilobytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

interface PoolBuild {
  puzzles: number;
  game: string;
  /** `performance.now()` when the build started. */
  startedAt: number;
}
