import { GameButton } from "~/components/GameButton";
import { TOOLTIP_ANCHOR_CLASS, useIconTooltip } from "~/components/IconTooltip";

import type { LetterFeedback } from "../../../games/word-guess/evaluation";
import { FEEDBACK_COLOURS, FEEDBACK_LABELS } from "./tileStyles";

/** A letter a–z, "Enter" or "Backspace". */
type GameKey = string;

const KEY_ROWS: readonly (readonly GameKey[])[] = [
  [..."qwertyuiop"],
  [..."asdfghjkl"],
  ["Enter", ..."zxcvbnm", "Backspace"],
];

interface KeyboardProps {
  letterFeedback: ReadonlyMap<string, LetterFeedback>;
  onLetter: (letter: string) => void;
  onDelete: () => void;
  onEnter: () => void;
  /** Off until the page has hydrated, because the keys do nothing before then. */
  enabled: boolean;
}

export function Keyboard({ letterFeedback, onLetter, onDelete, onEnter, enabled }: KeyboardProps) {
  const pressKey = (key: GameKey) => {
    if (key === "Enter") onEnter();
    else if (key === "Backspace") onDelete();
    else onLetter(key);
  };

  return (
    <fieldset aria-label="Keyboard" className="mx-auto grid w-full max-w-lg min-w-0 gap-1.5 select-none">
      {KEY_ROWS.map((row) => (
        <div key={row.join("")} className="flex justify-center gap-1.5">
          {row.map((key) =>
            key === "Backspace" ? (
              <BackspaceKey key={key} onPress={() => pressKey(key)} enabled={enabled} />
            ) : (
              <KeyButton
                key={key}
                gameKey={key}
                feedback={letterFeedback.get(key)}
                onPress={() => pressKey(key)}
                enabled={enabled}
              />
            ),
          )}
        </div>
      ))}
    </fieldset>
  );
}

function KeyButton({
  gameKey,
  feedback,
  onPress,
  enabled,
}: {
  gameKey: GameKey;
  feedback: LetterFeedback | undefined;
  onPress: () => void;
  enabled: boolean;
}) {
  const isLetter = gameKey.length === 1;
  const colours = feedback ? FEEDBACK_COLOURS[feedback] : UNUSED_KEY_COLOURS;

  return (
    <GameButton
      disabled={!enabled}
      aria-label={keyLabel(gameKey, feedback)}
      onClick={onPress}
      className={`${KEY_CLASSES} ${isLetter ? "max-w-11 flex-1 text-lg" : WIDE_KEY_CLASSES} ${colours}`}
    >
      {gameKey}
    </GameButton>
  );
}

const KEY_CLASSES =
  "flex h-14 touch-manipulation items-center justify-center rounded-md border font-semibold uppercase active:brightness-90 disabled:opacity-60";
const WIDE_KEY_CLASSES = "flex-[1.5] px-1 text-xs";
const UNUSED_KEY_COLOURS = "border-slate-200 bg-slate-200 text-slate-900";

/**
 * The Backspace key shows only an icon, so it has a tooltip naming it: below the key, where it covers no other key, and
 * never on touch, so fast typing isn't slowed.
 */
function BackspaceKey({ onPress, enabled }: { onPress: () => void; enabled: boolean }) {
  const { triggerProps, tooltip } = useIconTooltip("Delete letter", { placement: "below-end" });
  return (
    <GameButton
      disabled={!enabled}
      onClick={onPress}
      {...triggerProps}
      className={`${TOOLTIP_ANCHOR_CLASS} ${KEY_CLASSES} ${WIDE_KEY_CLASSES} ${UNUSED_KEY_COLOURS}`}
    >
      <BackspaceIcon />
      {tooltip}
    </GameButton>
  );
}

function keyLabel(gameKey: GameKey, feedback: LetterFeedback | undefined): string {
  if (gameKey === "Enter") return "Enter";
  const letter = gameKey.toUpperCase();
  return feedback ? `${letter}, ${FEEDBACK_LABELS[feedback]}` : letter;
}

function BackspaceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" strokeLinejoin="round" />
      <path d="m12 9 6 6m0-6-6 6" strokeLinecap="round" />
    </svg>
  );
}
