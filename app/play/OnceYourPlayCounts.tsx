import { type ReactNode, useState } from "react";

import type { GameSlug } from "../../games/rules";
import type { CalendarDate } from "../../server/shared/calendar-date";

/** A fade-in after the finish's animation, timed from when the panels were revealed (`performance.now()`). */
export interface FadeIn {
  revealedAt: number;
}

/**
 * What a game page shows once the player's own play, as the server has confirmed it, counts toward the streak (How
 * everyone did, Friends): nothing until then. It keys them by the puzzle, so each loads afresh on another puzzle's
 * page, and gives them a `FadeIn` to follow the finish's animation: only in a game whose finish has one
 * (`waitsForTheFinish`), for a play that finished while the page was open rather than one already done when it loaded.
 */
export function OnceYourPlayCounts({
  game,
  date,
  confirmedPlayCounts,
  waitsForTheFinish,
  children,
}: {
  game: GameSlug;
  date: CalendarDate;
  confirmedPlayCounts: boolean;
  waitsForTheFinish: boolean;
  children: (fadeIn: FadeIn | undefined) => ReactNode;
}) {
  const puzzleKey = `${game}:${date}`;
  const [trackedKey, setTrackedKey] = useState(puzzleKey);
  const [wasAlreadyConfirmed, setWasAlreadyConfirmed] = useState(confirmedPlayCounts);
  if (trackedKey !== puzzleKey) {
    setTrackedKey(puzzleKey);
    setWasAlreadyConfirmed(confirmedPlayCounts);
  }
  if (!confirmedPlayCounts) return null;
  return (
    <Revealed key={puzzleKey} fades={waitsForTheFinish && !wasAlreadyConfirmed}>
      {children}
    </Revealed>
  );
}

/** The panels, from the moment they're revealed, which it notes for their fade. */
function Revealed({ fades, children }: { fades: boolean; children: (fadeIn: FadeIn | undefined) => ReactNode }) {
  const [revealedAt] = useState(() => performance.now());
  return children(fades ? { revealedAt } : undefined);
}
