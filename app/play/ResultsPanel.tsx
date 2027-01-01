import { type ReactNode, useState } from "react";

import { GameButton } from "~/components/GameButton";

import type { Loaded } from "./load-once";
import type { FadeIn } from "./OnceYourPlayCounts";

/**
 * A panel of results shown once the player's play counts (How everyone did, Friends): its heading, "Loading…", a
 * failure with Try again, or what was loaded. With a `fadeIn`, it fades in after the finish's animation, taking the
 * time since the panels were revealed off its fade's delay: a panel that mounts late (when its first answer came)
 * still fades in with the others if it's within the delay, and simply appears after it.
 */
export function ResultsPanel<T>({
  headingId,
  title,
  failedText,
  fadeIn,
  loaded,
  tryAgain,
  children,
}: {
  headingId: string;
  title: string;
  failedText: string;
  fadeIn: FadeIn | undefined;
  loaded: Loaded<T>;
  tryAgain: () => void;
  children: (value: T) => ReactNode;
}) {
  const [lateByMs] = useState(() => (fadeIn ? performance.now() - fadeIn.revealedAt : 0));
  return (
    <section
      aria-labelledby={headingId}
      className={`mt-6 rounded-lg border border-stone-200 bg-white p-4${fadeIn ? " motion-safe:animate-results-in" : ""}`}
      style={fadeIn && lateByMs > 0 ? { animationDelay: `calc(var(--results-in-delay) - ${lateByMs}ms)` } : undefined}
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
