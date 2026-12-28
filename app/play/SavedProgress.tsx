import { Fragment, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { isAheadOf, type ProgressRules, type ProgressRulesFor, progressToResume } from "./progress-rules";
import { createProgressSaver, type ProgressSaver } from "./progress-saver";
import { datesWithUnsentProgress, forgetUnsentProgress, type PuzzleRef, readUnsentProgress } from "./unsent-progress";

interface SavedProgressProps<Progress> {
  puzzle: PuzzleRef;
  definition: unknown;
  /** The player's progress as saved on the server, from the page's loader. */
  serverProgress: unknown;
  progressRules: ProgressRulesFor<Progress>;
  /** Renders the game from `initialProgress`, calling `onProgressChange` whenever the player makes progress. */
  children: (initialProgress: Progress | undefined, onProgressChange: (progress: Progress) => void) => ReactNode;
}

/**
 * Saves a player's progress on a puzzle as they play: in this browser straight away, then to the server. Starts from
 * the server's progress, or this browser's when it is further along (play may have carried on offline or in another
 * tab), and restarts the game whenever the two are reconciled. Also sends progress left unsent on other days.
 */
export function SavedProgress<Progress>(props: SavedProgressProps<Progress>) {
  return <SavedProgressOnPuzzle key={`${props.puzzle.game}:${props.puzzle.date}`} {...props} />;
}

function SavedProgressOnPuzzle<Progress>({
  puzzle,
  definition,
  serverProgress,
  progressRules,
  children,
}: SavedProgressProps<Progress>) {
  const rules = useMemo(() => rulesOrThrow(progressRules, definition), [progressRules, definition]);
  const [resumed, setResumed] = useState(() => ({ progress: rules.parse(serverProgress), restarts: 0 }));
  const saver = useRef<ProgressSaver>(undefined);
  // SavedProgress remounts this component for each puzzle, so what it mounted with is what matters.
  const mountedWith = useRef({ puzzle, serverProgress, progressRules, rules });

  useEffect(() => {
    const restart = (progress: Progress) => setResumed((current) => ({ progress, restarts: current.restarts + 1 }));
    return startSaving(mountedWith.current, saver, restart);
  }, []);

  const onProgressChange = useCallback((progress: Progress) => saver.current?.save(progress), []);
  // Games call onProgressChange from event handlers, never while rendering.
  // oxlint-disable-next-line react/refs
  return <Fragment key={resumed.restarts}>{children(resumed.progress, onProgressChange)}</Fragment>;
}

/** Starts saving, resumes from this browser's progress if it's further along, and sends other days' unsent progress. */
function startSaving<Progress>(
  { puzzle, serverProgress, progressRules, rules }: MountedWith<Progress>,
  saver: RefObject<ProgressSaver | undefined>,
  restart: (progress: Progress) => void,
): () => void {
  const progressSaver = createProgressSaver({ puzzle, progressRules, onReconciled: restart });
  saver.current = progressSaver;

  // This browser's storage can only be read once hydrated, so the server's progress renders first.
  const resumeFrom = progressToResumeOnLoad(rules, rules.parse(serverProgress), puzzle);
  if (resumeFrom !== undefined) {
    restart(resumeFrom);
    progressSaver.save(resumeFrom);
  }

  const savers = [progressSaver, ...sendUnsentProgressFromOtherDays(puzzle, progressRules)];
  const retryAll = () => savers.forEach((each) => each.retry());
  window.addEventListener("online", retryAll);
  return () => {
    window.removeEventListener("online", retryAll);
    savers.forEach((each) => each.stop());
  };
}

interface MountedWith<Progress> {
  puzzle: PuzzleRef;
  serverProgress: unknown;
  progressRules: ProgressRulesFor<Progress>;
  rules: ProgressRules<Progress>;
}

function rulesOrThrow<Progress>(progressRules: ProgressRulesFor<Progress>, definition: unknown) {
  const rules = progressRules(definition);
  if (!rules) throw new Error("The puzzle's definition isn't valid for this game");
  return rules;
}

/** This browser's unsent progress, reconciled with the server's, when it has something the server doesn't. */
function progressToResumeOnLoad<Progress>(
  rules: ProgressRules<Progress>,
  server: Progress | undefined,
  puzzle: PuzzleRef,
): Progress | undefined {
  const unsent = readUnsentProgress(puzzle);
  const browser = rules.parse(unsent);
  const resumed = browser === undefined ? undefined : progressToResume(rules, server, browser);
  if (resumed !== undefined && isAheadOf(rules, server, resumed)) return resumed;
  forgetUnsentProgress(puzzle, unsent);
  return undefined;
}

function sendUnsentProgressFromOtherDays<Progress>(
  puzzle: PuzzleRef,
  progressRules: ProgressRulesFor<Progress>,
): ProgressSaver[] {
  return datesWithUnsentProgress(puzzle.game)
    .filter((date) => date !== puzzle.date)
    .map((date) => {
      const otherDay = { game: puzzle.game, date };
      const saver = createProgressSaver({ puzzle: otherDay, progressRules });
      saver.save(readUnsentProgress(otherDay));
      return saver;
    });
}
