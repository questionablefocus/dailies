import type { LetterFeedback } from "../../../games/word-guess/evaluation";
import { FEEDBACK_COLOURS, FEEDBACK_LABELS } from "./tileStyles";

/** A letter a–z, "Enter" or "Backspace", matching `KeyboardEvent.key` for the physical keyboard. */
export type GameKey = string;

const KEY_ROWS: readonly (readonly GameKey[])[] = [
  [..."qwertyuiop"],
  [..."asdfghjkl"],
  ["Enter", ..."zxcvbnm", "Backspace"],
];

interface KeyboardProps {
  letterFeedback: ReadonlyMap<string, LetterFeedback>;
  onKey: (key: GameKey) => void;
  /** Off until the page has hydrated, because the keys do nothing before then. */
  enabled: boolean;
}

export function Keyboard({ letterFeedback, onKey, enabled }: KeyboardProps) {
  return (
    <fieldset aria-label="Keyboard" className="mx-auto grid w-full max-w-lg min-w-0 gap-1.5 select-none">
      {KEY_ROWS.map((row) => (
        <div key={row.join("")} className="flex justify-center gap-1.5">
          {row.map((key) => (
            <KeyButton key={key} gameKey={key} feedback={letterFeedback.get(key)} onKey={onKey} enabled={enabled} />
          ))}
        </div>
      ))}
    </fieldset>
  );
}

function KeyButton({
  gameKey,
  feedback,
  onKey,
  enabled,
}: {
  gameKey: GameKey;
  feedback: LetterFeedback | undefined;
  onKey: (key: GameKey) => void;
  enabled: boolean;
}) {
  const isLetter = gameKey.length === 1;
  const colours = feedback ? FEEDBACK_COLOURS[feedback] : "border-slate-200 bg-slate-200 text-slate-900";

  return (
    <button
      type="button"
      disabled={!enabled}
      aria-label={keyLabel(gameKey, feedback)}
      // Keep focus off the keys so a physical Enter submits the guess instead of pressing the last key tapped.
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => onKey(gameKey)}
      className={`flex h-14 touch-manipulation items-center justify-center rounded-md border font-semibold uppercase active:brightness-90 disabled:opacity-60 ${
        isLetter ? "max-w-11 flex-1 text-lg" : "flex-[1.5] px-1 text-xs"
      } ${colours}`}
    >
      {gameKey === "Backspace" ? <BackspaceIcon /> : gameKey}
    </button>
  );
}

function keyLabel(gameKey: GameKey, feedback: LetterFeedback | undefined): string {
  if (gameKey === "Backspace") return "Delete letter";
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
