/** Set while the page reloads because a chunk failed to load, so a chunk that's really missing can't loop reloads. */
const RELOADED_FOR_MISSING_CHUNK = "dailies:reloaded-for-missing-chunk";

/**
 * Imports a chunk. A tab left open across a deploy asks for a chunk that no longer exists, so if the import fails while
 * online, the page reloads once to pick up the new build (as React Router does for route modules), rather than showing
 * an error. If it fails again after that reload, or offline, the error is passed on.
 *
 * `chunkKey` identifies which chunk triggered the reload so another chunk loading first (for example a game's
 * component before its word-list chunk) cannot clear this chunk's reload guard and cause a reload loop.
 */
export async function importOrReloadOnce<T>(load: () => Promise<T>, chunkKey = "1"): Promise<T> {
  try {
    const loaded = await load();
    forgetReload(chunkKey);
    return loaded;
  } catch (error) {
    if (typeof window === "undefined" || !navigator.onLine || !rememberReload(chunkKey)) throw error;
    window.location.reload();
    // The page is going away: never settle, so nothing renders an error in the meantime.
    return new Promise<T>(() => {});
  }
}

/** Notes that the page is reloading for a missing chunk; false if it already did (or storage is unavailable). */
function rememberReload(chunkKey: string): boolean {
  try {
    const stored = sessionStorage.getItem(RELOADED_FOR_MISSING_CHUNK);
    if (stored === chunkKey || stored === "1") return false;
    sessionStorage.setItem(RELOADED_FOR_MISSING_CHUNK, chunkKey);
    return true;
  } catch {
    return false;
  }
}

function forgetReload(chunkKey: string) {
  try {
    const stored = sessionStorage.getItem(RELOADED_FOR_MISSING_CHUNK);
    if (stored === chunkKey || stored === "1") sessionStorage.removeItem(RELOADED_FOR_MISSING_CHUNK);
  } catch {
    // Storage is unavailable, so nothing was remembered.
  }
}
