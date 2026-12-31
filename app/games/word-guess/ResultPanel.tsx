import type { Ref } from "react";

import { ResultCard } from "~/components/ResultCard";
import { ShareButton } from "~/components/ShareButton";

import { pluralise } from "../../../games/counts";
import { guessworkUi } from "./ui";

interface ResultPanelProps {
  solved: boolean;
  guessCount: number;
  answer: string;
  shareText: string;
  puzzleUrl: string;
  /** The heading, which the game focuses when finishing so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}

export function ResultPanel({ solved, guessCount, answer, shareText, puzzleUrl, headingRef }: ResultPanelProps) {
  return (
    <ResultCard
      theme={guessworkUi.theme}
      heading={solved ? `Solved in ${pluralise(guessCount, "guess", "guesses")}` : "Out of guesses"}
      headingRef={headingRef}
      className="mx-auto w-full max-w-sm p-5 shadow-sm"
      headingClassName="text-xl font-semibold"
    >
      <p className="mt-1">
        The word was <strong className="font-bold tracking-wide uppercase">{answer}</strong>
      </p>
      <div className="mt-4">
        <ShareButton result={shareText} url={puzzleUrl} />
      </div>
    </ResultCard>
  );
}
