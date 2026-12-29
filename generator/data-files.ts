/**
 * The repo's committed data files under `data/`, read by their path there, such as "words/word-guess-answers.txt". The
 * Worker reads the copies bundled into it (`server/word-lists.ts`), each imported only when first read; Node reads them
 * from disk (`generator/node/load-word-lists.ts`).
 */
export interface DataFiles {
  read(path: string): Promise<string>;
}

/** Loads something the first time it's asked for, then hands back the same result. */
export function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () => (loaded ??= load());
}
