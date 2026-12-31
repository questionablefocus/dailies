/**
 * The repo's committed data files under `data/`, read by their path there, such as "words/word-guess-answers.txt". The
 * Worker reads the copies bundled into it (`server/word-lists.ts`), each imported only when first read; Node reads them
 * from disk (`generator/node/disk-data-files.ts`).
 */
export interface DataFiles {
  read(path: string): Promise<string>;
}

/**
 * Loads something the first time it's asked for, then hands back the same result. If loading rejects, the cached
 * promise is cleared so a later call can retry.
 */
export function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () => {
    loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    return loaded;
  };
}
