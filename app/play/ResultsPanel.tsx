import type { ReactNode } from "react";

import { GameButton } from "~/components/GameButton";

import type { Loaded } from "./load-once";

/**
 * A panel of results shown once the player's play counts (How everyone did, Friends): its heading, "Loading…", a
 * failure with Try again, or what was loaded. `delayReveal` fades it in after the finish's animation.
 */
export function ResultsPanel<T>({
  headingId,
  title,
  failedText,
  delayReveal,
  loaded,
  tryAgain,
  children,
}: {
  headingId: string;
  title: string;
  failedText: string;
  delayReveal: boolean;
  loaded: Loaded<T>;
  tryAgain: () => void;
  children: (value: T) => ReactNode;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className={`mt-6 rounded-lg border border-stone-200 bg-white p-4${delayReveal ? " motion-safe:animate-results-in" : ""}`}
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {loaded.status === "loading" && <p className="mt-2 text-stone-600">Loading…</p>}
      {loaded.status === "failed" && (
        <div role="alert" className="mt-2 flex items-center gap-3 text-stone-700">
          <p>{failedText}</p>
          <GameButton onClick={tryAgain} className="rounded-full border-2 border-stone-300 px-4 py-1 font-medium">
            Try again
          </GameButton>
        </div>
      )}
      {loaded.status === "loaded" && children(loaded.value)}
    </section>
  );
}
