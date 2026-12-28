import { useEffect, useRef, useState } from "react";

import { type PuzzleRef, readLocalProgress, writeLocalProgress } from "./local-progress";
import { createProgressSaver, type ProgressSaver, type ProgressSize } from "./progress-saver";

interface SavedProgressOptions<Progress> {
  puzzle: PuzzleRef;
  /** The player's progress as saved on the server, from the page's loader. */
  serverProgress: Progress | undefined;
  /** Reads progress kept in this browser, which may be stale or corrupt, returning it only if it's valid. */
  parseProgress: (value: unknown) => Progress | undefined;
  sizeOf: ProgressSize<Progress>;
}

interface SavedProgress<Progress> {
  /** The progress to start the game from. */
  progress: Progress | undefined;
  /** Changes when progress kept in this browser replaces the server's, so the game can restart from it. */
  restoredFrom: "server" | "browser";
  saveProgress: (progress: Progress) => void;
}

/**
 * A player's progress on a puzzle, saved as they play. Starts from whichever of the server's and this browser's
 * progress is further along (play may have carried on offline), keeps the latest in this browser, and saves it to
 * the server, retrying once the browser is back online.
 */
export function useSavedProgress<Progress>(options: SavedProgressOptions<Progress>): SavedProgress<Progress> {
  const [restored, setRestored] = useState<RestoredProgress<Progress>>({
    progress: options.serverProgress,
    restoredFrom: "server",
  });
  const saver = useRef<ProgressSaver<Progress>>(undefined);
  // Callers remount the game for each puzzle, so the options it mounted with stay the ones that matter.
  const optionsOnMount = useRef(options);

  useEffect(() => {
    const progressSaver = startSaving(optionsOnMount.current, (progress) => {
      // This browser's storage can only be read once hydrated, so the server's progress renders first.
      setRestored({ progress, restoredFrom: "browser" });
    });
    saver.current = progressSaver;

    const retry = () => progressSaver.retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  return { ...restored, saveProgress: (progress) => saver.current?.save(progress) };
}

type RestoredProgress<Progress> = Pick<SavedProgress<Progress>, "progress" | "restoredFrom">;

/** Starts saving from the server's progress, unless this browser has progress that is further along. */
function startSaving<Progress>(
  { puzzle, serverProgress, parseProgress, sizeOf }: SavedProgressOptions<Progress>,
  restoreFromBrowser: (progress: Progress) => void,
): ProgressSaver<Progress> {
  const serverSize = serverProgress === undefined ? 0 : sizeOf(serverProgress);
  const saver = createProgressSaver(puzzle, sizeOf, serverSize);

  const local = readLocalProgress(puzzle);
  const localProgress = local && parseProgress(local.progress);
  if (localProgress !== undefined && sizeOf(localProgress) > serverSize) {
    restoreFromBrowser(localProgress);
    saver.save(localProgress);
  } else if (serverProgress !== undefined) {
    writeLocalProgress(puzzle, { progress: serverProgress, saved: true });
  }
  return saver;
}
