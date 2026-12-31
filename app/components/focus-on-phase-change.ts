import { type RefObject, useEffect, useEffectEvent, useRef } from "react";

/**
 * Moves focus to the phase's target whenever a game changes phase, since what had focus may be disabled or gone (such
 * as the result heading on a solve, so it is announced). Nothing moves on the first render, so a reloaded puzzle keeps
 * focus where the browser put it.
 */
export function useFocusOnPhaseChange<Phase extends string>(
  phase: Phase,
  targets: Readonly<Record<Phase, RefObject<{ focus(): void } | null>>>,
) {
  const shownPhase = useRef(phase);
  const focusTargetFor = useEffectEvent((nextPhase: Phase) => {
    targets[nextPhase].current?.focus();
  });

  useEffect(() => {
    if (shownPhase.current === phase) return;
    shownPhase.current = phase;
    focusTargetFor(phase);
  }, [phase]);
}
