import { type ComponentType, useEffect, useId, useRef } from "react";

import { GameButton } from "~/components/GameButton";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "~/components/IconTooltip";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import { hasSeenHowToPlay, rememberSeenHowToPlay } from "./seen-how-to-play";

/**
 * A "?" button in a game's header, named by its tooltip, that opens "How to play" in a modal dialog. The dialog opens
 * by itself on the player's first visit to the game, then only when asked for. A native `<dialog>` moves focus in and
 * back out, closes on Escape and keeps the page behind it inert; keys pressed in it don't reach the game.
 */
export function HowToPlay({ game, Rules }: { game: GameSlug; Rules: ComponentType }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const autoOpenedFor = useRef<GameSlug>(undefined);
  const titleId = useId();
  const { triggerProps, tooltip, ignoreNextFocus } = useIconTooltip("How to play", { placement: "start" });
  const { name } = gameBySlug[game];

  const openDialog = () => {
    if (!dialog.current || dialog.current.open) return;
    // Closing the dialog gives focus back to "?", which the player has just used: no need to name it again.
    ignoreNextFocus();
    dialog.current.showModal();
  };

  useEffect(() => {
    const element = dialog.current;
    if (!hasSeenHowToPlay(game) || autoOpenedFor.current === game) {
      rememberSeenHowToPlay(game);
      autoOpenedFor.current = game;
      if (element && !element.open) element.showModal();
    }
    return () => {
      if (element?.open) element.close();
    };
  }, [game]);

  return (
    <>
      <GameButton
        aria-haspopup="dialog"
        onClick={openDialog}
        {...triggerProps}
        className={`${TOOLTIP_ANCHOR_CLASS} flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-stone-300 bg-white text-lg font-bold text-stone-700 hover:border-stone-500`}
      >
        <span aria-hidden="true">?</span>
        {tooltip}
      </GameButton>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- native dialog closes on Escape; click only dismisses on backdrop */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-lg p-0 text-stone-800 shadow-xl backdrop:bg-stone-900/50"
      >
        <div className="p-6">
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
        </div>
      </dialog>
    </>
  );
}
