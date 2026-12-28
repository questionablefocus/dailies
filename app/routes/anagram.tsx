import { env } from "cloudflare:workers";
import { data } from "react-router";

import { WordsmithGame } from "~/games/anagram/WordsmithGame";
import { PuzzleHeading } from "~/play/PuzzleHeading";
import { PuzzleUnavailable, type PuzzleUnavailableReason, UNAVAILABLE_STATUS } from "~/play/PuzzleUnavailable";
import { useSavedProgress } from "~/play/useSavedProgress";

import { type AnagramProgress, validateProgress } from "../../games/anagram/progress";
import { type AnagramPuzzle, parsePuzzle } from "../../games/anagram/puzzle";
import { findGame } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { openPuzzle } from "../../server/open-puzzle";
import { createServices } from "../../server/services";
import type { Route } from "./+types/anagram";

const GAME_NAME = findGame("anagram")!.name;
const GAME_PATH = "/anagram";

/** `/anagram` is today's puzzle in the player's time zone; `/anagram/:date` is the puzzle for a date. */
export async function loader({ request, params }: Route.LoaderArgs) {
  const services = createServices(env);
  const { player, headers: responseHeaders } = await recognisePlayer(request, services, new Date());
  responseHeaders.set("Cache-Control", "private, no-store");

  const date = params.date ?? player.today;
  const opened = await openPuzzle(services, {
    game: "anagram",
    date,
    playerId: player.playerId,
    playerToday: player.today,
  });
  if (!opened.opened) {
    const unavailable: PuzzleUnavailableReason = { reason: opened.reason, isToday: params.date === undefined };
    throw data(unavailable, { status: UNAVAILABLE_STATUS[opened.reason], headers: responseHeaders });
  }

  const play = await services.plays.find(player.playerId, opened.puzzle.id);
  return data(
    {
      puzzle: parsePuzzle(opened.puzzle.definition)!,
      number: opened.puzzle.number,
      date: opened.puzzle.date,
      savedProgress: (play?.progress as AnagramProgress | undefined) ?? null,
    },
    { headers: responseHeaders },
  );
}

export function headers({ loaderHeaders, errorHeaders }: Route.HeadersArgs) {
  return errorHeaders ?? loaderHeaders;
}

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  const title = loaderData ? `${GAME_NAME} #${loaderData.number}` : GAME_NAME;
  return [{ title: `${title} | Dailies` }];
}

export default function WordsmithPage({ loaderData }: Route.ComponentProps) {
  const { puzzle, number, date, savedProgress } = loaderData;
  return (
    <>
      <PuzzleHeading gameName={GAME_NAME} number={number} date={date} />
      <SavedWordsmithGame key={date} puzzle={puzzle} number={number} date={date} savedProgress={savedProgress} />
    </>
  );
}

interface SavedWordsmithGameProps {
  puzzle: AnagramPuzzle;
  number: number;
  date: string;
  savedProgress: AnagramProgress | null;
}

function SavedWordsmithGame({ puzzle, number, date, savedProgress }: SavedWordsmithGameProps) {
  const {
    progress: startingProgress,
    restoredFrom,
    saveProgress,
  } = useSavedProgress({
    puzzle: { game: "anagram", date },
    serverProgress: savedProgress ?? undefined,
    parseProgress: (value) => {
      const validation = validateProgress(puzzle, value);
      return validation.valid ? validation.progress : undefined;
    },
    sizeOf: (progress) => progress.foundWords.length,
  });

  return (
    <WordsmithGame
      key={restoredFrom}
      puzzle={puzzle}
      puzzleNumber={number}
      initialProgress={startingProgress}
      onProgressChange={saveProgress}
    />
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PuzzleUnavailable error={error} gameName={GAME_NAME} gamePath={GAME_PATH} />;
}
