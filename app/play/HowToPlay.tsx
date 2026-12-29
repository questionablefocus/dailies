import { useEffect, useId, useRef } from "react";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import { gameUis } from "../games";

/**
 * A "?" button in a game's header that opens "How to play" in a modal dialog. The dialog opens by itself on the
 * player's first visit to the game, then only when asked for. A native `<dialog>` moves focus in and back out,
 * closes on Escape and keeps the page behind it inert.
 */
export function HowToPlay({ game }: { game: GameSlug }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { name } = gameBySlug[game];
  const { HowToPlay: Rules } = gameUis[game];

  useEffect(() => {
    if (hasSeenHowToPlay(game)) return;
    rememberSeenHowToPlay(game);
    dialog.current?.showModal();
  }, [game]);

  return (
    <>
      <button
        type="button"
        aria-label="How to play"
        onClick={() => dialog.current?.showModal()}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-stone-300 bg-white text-lg font-bold text-stone-700 hover:border-stone-500"
      >
        ?
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-lg p-6 text-stone-800 shadow-xl backdrop:bg-stone-900/50"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">
            {`How to play ${name}`}
          </h2>
          <form method="dialog">
            <button type="submit" className="rounded-full border-2 border-stone-300 px-4 py-1 font-medium">
              Close
            </button>
          </form>
        </div>
        <Rules />
      </dialog>
    </>
  );
}

function storageKey(game: GameSlug): string {
  return `dailies:seen-how-to-play:${game}`;
}

/** True once the player has been shown how to play the game in this browser (or when storage can't tell). */
function hasSeenHowToPlay(game: GameSlug): boolean {
  try {
    return window.localStorage.getItem(storageKey(game)) !== null;
  } catch {
    // Without storage we can't remember, so don't open it on every visit.
    return true;
  }
}

function rememberSeenHowToPlay(game: GameSlug): void {
  try {
    window.localStorage.setItem(storageKey(game), "1");
  } catch {
    // Nothing to remember it in.
  }
}
