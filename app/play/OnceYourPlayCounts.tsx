import { Fragment, type ReactNode, useState } from "react";

import type { GameSlug } from "../../games/rules";
import type { CalendarDate } from "../../server/shared/calendar-date";

/**
 * What a game page shows once the player's own play, as the server has confirmed it, counts toward the streak (How
 * everyone did, Friends): nothing until then. It keys them by the puzzle, so each loads afresh on another puzzle's
 * page, and tells them whether to fade in after the finish's animation: only in a game whose finish has one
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
  children: (delayReveal: boolean) => ReactNode;
}) {
  const puzzleKey = `${game}:${date}`;
  const [trackedKey, setTrackedKey] = useState(puzzleKey);
  const [wasAlreadyConfirmed, setWasAlreadyConfirmed] = useState(confirmedPlayCounts);
  if (trackedKey !== puzzleKey) {
    setTrackedKey(puzzleKey);
    setWasAlreadyConfirmed(confirmedPlayCounts);
  }
  if (!confirmedPlayCounts) return null;
  return <Fragment key={puzzleKey}>{children(waitsForTheFinish && !wasAlreadyConfirmed)}</Fragment>;
}
