import type { ReactNode } from "react";

import { GameButton } from "~/components/GameButton";

import type { TapMode } from "./useSumStrikeGame";

/**
 * Chooses what tapping a cell does. It is one switch, Circle mode on or off, drawn as two halves: pressing either half
 * flips it, so the player never has to find the half that isn't chosen. Its name, "Strike out Circle mode", starts with
 * the visible text and holds both labels, so voice control's "tap Strike out" and "tap Circle" both reach it.
 */
export function ModeToggle({
  mode,
  disabled,
  onChange,
}: {
  mode: TapMode;
  disabled?: boolean;
  onChange: (mode: TapMode) => void;
}) {
  const circling = mode === "circle";
  return (
    <GameButton
      role="switch"
      aria-checked={circling}
      disabled={disabled}
      onClick={() => onChange(circling ? "strike" : "circle")}
      className="flex rounded-full border-2 border-stone-300 bg-white p-1 disabled:opacity-60"
    >
      <ModeHalf chosen={!circling} icon={<StrikeIcon />} label="Strike out" />
      <ModeHalf chosen={circling} icon={<CircleIcon />} label="Circle" />
      <span className="sr-only">mode</span>
    </GameButton>
  );
}

function ModeHalf({ chosen, icon, label }: { chosen: boolean; icon: ReactNode; label: string }) {
  return (
    <span
      className={`flex min-h-11 items-center gap-2 rounded-full px-4 font-medium ${
        chosen ? "bg-violet-700 text-white" : "text-stone-700"
      }`}
    >
      {icon}
      {label}
    </span>
  );
}

/** A cell with a slash through it, as struck cells have. */
function StrikeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="14" height="14" rx="3" />
      <path d="M2 18L18 2" strokeLinecap="round" />
    </svg>
  );
}

/** A circled cell. */
function CircleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="10" cy="10" r="8" />
      <circle cx="10" cy="10" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}
