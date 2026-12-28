import { WordsmithGame } from "~/games/anagram/WordsmithGame";
import { dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle, dailyPuzzleTitle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { startProgress } from "../../games/anagram/progress";
import { wordsmithProgressRules } from "../../games/anagram/progress-rules";
import type { Route } from "./+types/anagram";

/** `/anagram` is today's puzzle in the player's time zone; `/anagram/:date` is the puzzle for a date. */
export const loader = ({ request, params }: Route.LoaderArgs) =>
  loadDailyPuzzle(request, params.date, wordsmithProgressRules);

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  return [{ title: dailyPuzzleTitle("anagram", loaderData) }];
}

export default function WordsmithPage({ loaderData: page }: Route.ComponentProps) {
  return (
    <DailyPuzzle rules={wordsmithProgressRules} page={page}>
      {(progress, onProgress) => (
        <WordsmithGame
          puzzle={page.puzzle}
          puzzleNumber={page.number}
          progress={progress ?? startProgress()}
          onProgress={onProgress}
        />
      )}
    </DailyPuzzle>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PuzzleUnavailable error={error} game="anagram" />;
}
