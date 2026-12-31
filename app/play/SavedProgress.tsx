import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import type { ProgressRules } from "../../games/game-rules";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { createProgressSaver, type ProgressSaver, whileOpen } from "./progress-saver";
import {
  datesWithUnsentProgress,
  discardUnsentProgress,
  latestUnsentProgress,
  type PuzzleRef,
  unsentProgressStorageKey,
} from "./unsent-progress";

export interface SavedPlay<Progress> {
  progress: Progress;
  onProgress: (progress: Progress) => void;
  confirmedPlayCounts: boolean;
}

interface SavedProgressProps<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  date: CalendarDate;
  puzzle: Puzzle;
  /** The player's progress as saved on the server (the game's start if they haven't played), from the loader. */
  serverProgress: Progress;
  /**
   * Renders the game with the player's `progress`, calling `onProgress` whenever they make a move.
   * `confirmedPlayCounts` is whether the progress the server has confirmed, which trails `progress` while a save is on
   * its way, counts toward the streak.
   */
  children: (play: SavedPlay<Progress>) => ReactNode;
}

/**
 * Saves a player's progress on a puzzle as they play: in this browser straight away, then to the server once they stop
 * for a few seconds, or at once when the play starts to count or the page is hidden. Starts from
 * the server's progress, or this browser's unsent progress when it carries on from the server's, and shows the
 * server's progress whenever a save comes back with more (from another tab or device). Also sends progress left
 * unsent on other days.
 */
export function SavedProgress<Puzzle, Progress>(props: SavedProgressProps<Puzzle, Progress>) {
  return <SavedProgressOnPuzzle key={`${props.rules.game}:${props.date}`} {...props} />;
}

function SavedProgressOnPuzzle<Puzzle, Progress>({
  rules,
  date,
  puzzle,
  serverProgress,
  children,
}: SavedProgressProps<Puzzle, Progress>) {
  const [progress, setProgress] = useState(serverProgress);
  const [confirmedProgress, setConfirmedProgress] = useState(serverProgress);
  const [syncedServerProgress, setSyncedServerProgress] = useState(serverProgress);
  const [initialPuzzle] = useState(puzzle);
  const [initialServerProgress] = useState(serverProgress);
  const [saver] = useState(() =>
    createProgressSaver(
      { game: rules.game, date },
      {
        onServerProgress(saved) {
          const parsed = rules.parseStoredProgress(initialPuzzle, saved);
          if (parsed === undefined) return;
          setProgress(parsed);
          setConfirmedProgress(parsed);
        },
      },
    ),
  );

  // Reconcile if React Router revalidates with newer server progress, without restarting savers.
  if (serverProgress !== syncedServerProgress) {
    setSyncedServerProgress(serverProgress);
    if (rules.extendsProgress(confirmedProgress, serverProgress)) setConfirmedProgress(serverProgress);
    if (rules.extendsProgress(progress, serverProgress)) setProgress(serverProgress);
  }

  useEffect(
    () =>
      startSaving({
        rules,
        date,
        puzzle: initialPuzzle,
        serverProgress: initialServerProgress,
        saver,
        resumeFrom: setProgress,
        syncFromOtherTab: (fromOtherTab) =>
          setProgress((current) => {
            if (rules.mergeProgress) return rules.mergeProgress(initialPuzzle, current, fromOtherTab);
            return rules.extendsProgress(current, fromOtherTab) ? fromOtherTab : current;
          }),
      }),
    [rules, date, initialPuzzle, initialServerProgress, saver],
  );

  // Worked out when the server confirms progress rather than on every render.
  const confirmedPlayCounts = useMemo(
    () => playCounts(rules, puzzle, confirmedProgress),
    [rules, puzzle, confirmedProgress],
  );

  const onProgress = useCallback(
    (next: Progress) => {
      const where = { game: rules.game, date };
      const { progress: merged, yieldedToOtherTab } = withUnsentProgressFromOtherTabs(
        rules,
        puzzle,
        where,
        progress,
        next,
      );
      setProgress(merged);
      if (!yieldedToOtherTab) saver.save(merged);
      // How everyone did waits for the server to have the play that counts.
      if (!confirmedPlayCounts && playCounts(rules, puzzle, merged)) saver.sendNow();
    },
    [rules, puzzle, date, saver, progress, confirmedPlayCounts],
  );

  return children({ progress, onProgress, confirmedPlayCounts });
}

interface SavingStart<Puzzle, Progress> {
  rules: ProgressRules<Puzzle, Progress>;
  date: CalendarDate;
  puzzle: Puzzle;
  serverProgress: Progress;
  saver: ProgressSaver;
  resumeFrom: (progress: Progress) => void;
  syncFromOtherTab: (progress: Progress) => void;
}

/**
 * Resumes from this browser's unsent progress if it carries on from the server's, sends it (and other days' unsent
 * progress), reflects updates made in sibling tabs straight away, sends again whenever the browser comes back online,
 * and sends progress waiting for the player to stop at once when the page is hidden or closed (a keepalive request, so
 * it outlives the page).
 */
function startSaving<Puzzle, Progress>({
  rules,
  date,
  puzzle,
  serverProgress,
  saver,
  resumeFrom,
  syncFromOtherTab,
}: SavingStart<Puzzle, Progress>): () => void {
  const thisPuzzle = { game: rules.game, date };
  // This browser's storage can only be read once hydrated, so the server's progress renders first.
  const browserProgress = unsentProgressOn(rules, puzzle, thisPuzzle);
  if (browserProgress !== undefined && rules.extendsProgress(serverProgress, browserProgress)) {
    resumeFrom(browserProgress);
  }

  const otherDays = datesWithUnsentProgress(rules.game)
    .filter((otherDate) => otherDate !== date)
    .map((otherDate) => createProgressSaver({ game: rules.game, date: otherDate }));
  const savers = [saver, ...otherDays];
  const resumeSaving = () => savers.forEach((each) => each.resume());
  const sendNow = () => savers.forEach((each) => each.sendNow());
  const sendNowIfHidden = () => {
    if (document.visibilityState === "hidden") sendNow();
  };
  const thisPuzzleKey = unsentProgressStorageKey(thisPuzzle);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== thisPuzzleKey) return;
    const fromOtherTab = unsentProgressOn(rules, puzzle, thisPuzzle);
    if (fromOtherTab !== undefined) syncFromOtherTab(fromOtherTab);
  };
  resumeSaving();
  const closePuzzle = whileOpen(saver);
  window.addEventListener("storage", onStorage);
  window.addEventListener("online", resumeSaving);
  document.addEventListener("visibilitychange", sendNowIfHidden);
  window.addEventListener("pagehide", sendNow);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("online", resumeSaving);
    document.removeEventListener("visibilitychange", sendNowIfHidden);
    window.removeEventListener("pagehide", sendNow);
    closePuzzle();
    savers.forEach((each) => each.pause());
  };
}

/** This browser's unsent progress on the puzzle, forgetting it if it isn't valid progress on this puzzle. */
function unsentProgressOn<Puzzle, Progress>(
  rules: ProgressRules<Puzzle, Progress>,
  puzzle: Puzzle,
  where: PuzzleRef,
): Progress | undefined {
  const unsent = latestUnsentProgress(where);
  if (!unsent) return undefined;
  const progress = rules.parseStoredProgress(puzzle, unsent.progress);
  if (progress === undefined) discardUnsentProgress(where, unsent);
  return progress;
}

/**
 * Two tabs playing offline share this browser's unsent progress. Where moves merge, keep the other tab's moves too
 * rather than overwrite them. Where they can't, the progress made first wins, as it would on the server: if the other
 * tab carried on from where this tab was (`previous`) and this move doesn't carry on from it, the move gives way.
 * Unsent progress that this tab was never at (stale, or from a tab that fell behind) never rewinds it.
 */
function withUnsentProgressFromOtherTabs<Puzzle, Progress>(
  rules: ProgressRules<Puzzle, Progress>,
  puzzle: Puzzle,
  where: PuzzleRef,
  previous: Progress,
  next: Progress,
): { progress: Progress; yieldedToOtherTab: boolean } {
  const unsent = unsentProgressOn(rules, puzzle, where);
  if (unsent === undefined) return { progress: next, yieldedToOtherTab: false };
  if (rules.mergeProgress) return { progress: rules.mergeProgress(puzzle, next, unsent), yieldedToOtherTab: false };
  const otherTabMovedFirst = rules.extendsProgress(previous, unsent) && !rules.extendsProgress(unsent, next);
  return otherTabMovedFirst
    ? { progress: unsent, yieldedToOtherTab: true }
    : { progress: next, yieldedToOtherTab: false };
}

/** True once a play has done enough to count toward the daily streak, from which point how everyone did shows. */
function playCounts<Puzzle, Progress>(rules: ProgressRules<Puzzle, Progress>, puzzle: Puzzle, progress: Progress) {
  return rules.countsTowardStreak(rules.outcomeOf(puzzle, progress));
}
