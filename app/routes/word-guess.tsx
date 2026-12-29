import { GuessworkGame } from "~/games/word-guess/GuessworkGame";
import { loadDailyPuzzleInBrowser } from "~/play/daily-puzzle-client-loader";
import { dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle, dailyPuzzleTitle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { guessworkProgressRules } from "../../games/word-guess/progress-rules";
import type { Route } from "./+types/word-guess";

/** `/word-guess` is today's puzzle in the player's time zone; `/word-guess/:date` is the puzzle for a date. */
export const loader = ({ request, params }: Route.LoaderArgs) =>
  loadDailyPuzzle(request, params.date, guessworkProgressRules);

export const clientLoader = (args: Route.ClientLoaderArgs) => loadDailyPuzzleInBrowser(args);

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  return [{ title: dailyPuzzleTitle("word-guess", loaderData) }];
}

export default function GuessworkPage({ loaderData: page }: Route.ComponentProps) {
  return (
    <DailyPuzzle rules={guessworkProgressRules} page={page}>
      {(progress, onProgress) => (
        <GuessworkGame puzzle={page.puzzle} puzzleNumber={page.number} progress={progress} onProgress={onProgress} />
      )}
    </DailyPuzzle>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PuzzleUnavailable error={error} game="word-guess" />;
}
