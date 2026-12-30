import type { Plays } from "../plays/plays";
import type { PuzzleCatalog } from "../puzzles/puzzle-catalog";

/**
 * How many plays one hourly run upgrades. Each costs a D1 update (and its puzzle a read, once per run), so a run stays
 * well inside the Workers Free plan's 50 queries alongside publishing.
 */
const PLAYS_PER_RUN = 5;

/**
 * One-off upgrade for goal words: works out again, from their progress, the outcomes of Wordsmith plays saved before
 * goal words, so plays that already hold every goal word count as done on the home page and in stats. A few per
 * hourly run until none are left, after which finding them reads nothing. Returns how many it upgraded.
 */
export async function upgradeWordsmithPlaysWithoutGoalWords(plays: Plays, puzzles: PuzzleCatalog): Promise<number> {
  const playsToUpgrade = await plays.listWordsmithWithoutGoalWords(PLAYS_PER_RUN);
  const dates = [...new Set(playsToUpgrade.map((play) => play.puzzleDate))];
  const puzzlesByDate = new Map(
    await Promise.all(dates.map(async (date) => [date, await puzzles.find("anagram", date)] as const)),
  );
  const upgraded = await Promise.all(
    playsToUpgrade.map((play) => {
      const puzzle = puzzlesByDate.get(play.puzzleDate);
      if (puzzle?.id !== play.puzzleId) throw new Error(`No Wordsmith puzzle ${play.puzzleId} for play ${play.id}`);
      return plays.refreshOutcome(play, puzzle.definition);
    }),
  );
  return upgraded.filter(Boolean).length;
}
