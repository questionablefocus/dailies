import { TargetGame } from "~/games/target/TargetGame";
import { loadDailyPuzzleInBrowser } from "~/play/daily-puzzle-client-loader";
import { dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle, dailyPuzzleTitle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { targetRules } from "../../games/target";
import type { Route } from "./+types/target";

/** `/target` is today's puzzle in the player's time zone; `/target/:date` is the puzzle for a date. */
export const loader = ({ request, params }: Route.LoaderArgs) => loadDailyPuzzle(request, params.date, targetRules);

export const clientLoader = (args: Route.ClientLoaderArgs) => loadDailyPuzzleInBrowser(args);

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  return [{ title: dailyPuzzleTitle("target", loaderData) }];
}

export default function TargetPage({ loaderData: page }: Route.ComponentProps) {
  return (
    <DailyPuzzle rules={targetRules} page={page}>
      {(progress, onProgress) => (
        <TargetGame puzzle={page.puzzle} puzzleNumber={page.number} progress={progress} onProgress={onProgress} />
      )}
    </DailyPuzzle>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PuzzleUnavailable error={error} game="target" />;
}
