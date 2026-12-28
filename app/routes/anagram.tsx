import { wordsmithProgressRules } from "~/games/anagram/progress-rules";
import { WordsmithGame } from "~/games/anagram/WordsmithGame";
import { dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle, dailyPuzzleTitle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { parsePuzzle } from "../../games/anagram/puzzle";
import type { Route } from "./+types/anagram";

/** `/anagram` is today's puzzle in the player's time zone; `/anagram/:date` is the puzzle for a date. */
export const loader = ({ request, params }: Route.LoaderArgs) =>
  loadDailyPuzzle(request, params.date, "anagram", parsePuzzle);

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  return [{ title: dailyPuzzleTitle("anagram", loaderData) }];
}

export default function WordsmithPage({ loaderData: page }: Route.ComponentProps) {
  return (
    <DailyPuzzle game="anagram" page={page} progressRules={wordsmithProgressRules}>
      {(initialProgress, onProgressChange) => (
        <WordsmithGame
          puzzle={page.puzzle}
          puzzleNumber={page.number}
          initialProgress={initialProgress}
          onProgressChange={onProgressChange}
        />
      )}
    </DailyPuzzle>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PuzzleUnavailable error={error} game="anagram" />;
}
