import { useEffect, useRef } from "react";

import { ShareButton } from "~/components/ShareButton";

interface ResultPanelProps {
  solved: boolean;
  guessCount: number;
  answer: string;
  shareText: string;
  puzzleUrl: string;
}

export function ResultPanel({ solved, guessCount, answer, shareText, puzzleUrl }: ResultPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="guesswork-result"
      className="mx-auto w-full max-w-sm rounded-lg bg-white p-5 text-center shadow-sm"
    >
      <h2 id="guesswork-result" ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
        {solved ? `Solved in ${guessCount} ${guessCount === 1 ? "guess" : "guesses"}` : "Out of guesses"}
      </h2>
      <p className="mt-1 text-slate-600">
        The word was <strong className="font-bold tracking-wide text-slate-900 uppercase">{answer}</strong>
      </p>
      <div className="mt-4 flex justify-center">
        <ShareButton result={shareText} url={puzzleUrl} />
      </div>
    </section>
  );
}
