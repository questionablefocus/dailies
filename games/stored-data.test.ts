import { describe, expect, it } from "vitest";

import { type GameSlug, games } from "./catalog";
import { gameRules } from "./rules";

/**
 * Rows as the code before the shared rules contract stored them (puzzles from `word-guess@1` and `anagram@1`, plays
 * saved through the API), copied verbatim from a database it wrote. Production holds rows of exactly these shapes, so
 * every one must still read back the same. Target's rows are the shapes it launches with, so they stay readable too.
 */
const storedRows: Record<
  GameSlug,
  { definition: string; repeatKey: string; plays: { progress: string; outcome: string }[] }
> = {
  "word-guess": {
    definition: '{"answer":"dorky"}',
    repeatKey: "dorky",
    plays: [
      { progress: '{"guesses":["sound"]}', outcome: '{"solved":false,"guesses":1}' },
      { progress: '{"guesses":["sound","dorky"]}', outcome: '{"solved":true,"guesses":2}' },
      {
        progress: '{"guesses":["sound","fight","query","civic","tempo","boxes"]}',
        outcome: '{"solved":false,"guesses":6}',
      },
    ],
  },
  anagram: {
    definition:
      '{"letters":["a","l","n","o","p","t","u"],"words":["allot","alto","annual","annul","anon","appal","appall",' +
      '"aunt","auto","loan","loll","loon","loop","loot","lull","noon","noun","null","onto","opal","output","pall",' +
      '"pant","papa","papal","plan","plant","platoon","plop","plot","poll","pollutant","polo","pontoon","pool",' +
      '"potato","pout","pull","pulp","punt","putt","tall","talon","tattoo","taunt","taut","toll","tonal","tool",' +
      '"toot","total","tout","tuna","unto","upon"],"pangrams":["pollutant"],"maxScore":143}',
    repeatKey: "alnoptu",
    plays: [
      {
        progress: '{"foundWords":["alto"]}',
        outcome: '{"words":1,"score":1,"milestone":"warming-up","pangramsFound":0}',
      },
      {
        progress: '{"foundWords":["alto","anon","aunt","auto","loan","loll","loon","loop","loot"]}',
        outcome: '{"words":9,"score":9,"milestone":"getting-going","pangramsFound":0}',
      },
    ],
  },
  target: {
    definition:
      '{"numbers":[100,8,7,5,3,2],"target":803,"par":3,"solution":[{"left":0,"operator":"*","right":1},' +
      '{"left":6,"operator":"+","right":4}]}',
    repeatKey: "100 8 7 5 3 2 803",
    plays: [
      {
        progress: '{"tries":[[{"left":0,"operator":"+","right":1}]],"revealed":false}',
        outcome: '{"revealed":false,"tries":1,"par":3,"solved":false,"numbersUsed":null,"closestAway":695}',
      },
      {
        progress:
          '{"tries":[[{"left":0,"operator":"*","right":1},{"left":6,"operator":"+","right":2}]],"revealed":true}',
        outcome: '{"revealed":true,"tries":1,"par":3,"solved":false,"numbersUsed":null,"closestAway":4}',
      },
      {
        progress:
          '{"tries":[[{"left":0,"operator":"+","right":1}],[{"left":2,"operator":"+","right":3},' +
          '{"left":0,"operator":"*","right":1},{"left":7,"operator":"+","right":4}]],"revealed":false}',
        outcome: '{"revealed":false,"tries":2,"par":3,"solved":true,"numbersUsed":3,"closestAway":0}',
      },
    ],
  },
};

type StoredRows = (typeof storedRows)[GameSlug];

/** Reads a stored definition with its game's rules, and its repeat key. */
function readStoredPuzzle<G extends GameSlug>(game: G, definition: string) {
  const rules = gameRules[game];
  const puzzle = rules.parsePuzzle(JSON.parse(definition));
  return { puzzle, repeatKey: puzzle && rules.repeatKeyOf(puzzle) };
}

/** Reads a stored play with its game's rules, and the outcome the rules work out from its progress. */
function readStoredPlay<G extends GameSlug>(game: G, definition: string, play: StoredRows["plays"][number]) {
  const rules = gameRules[game];
  const { puzzle } = readStoredPuzzle(game, definition);
  if (puzzle === undefined) throw new Error(`The stored ${game} definition doesn't parse`);
  const progress = rules.parseStoredProgress(puzzle, JSON.parse(play.progress));
  return {
    progress,
    outcome: rules.parseOutcome(JSON.parse(play.outcome)),
    workedOutOutcome: progress && rules.outcomeOf(puzzle, progress),
  };
}

describe.each(games.map((game) => game.slug))("%s data stored by earlier code", (game) => {
  const rows = storedRows[game];

  it("reads its puzzle definitions, with the repeat key migration 0002 gave them", () => {
    expect(readStoredPuzzle(game, rows.definition)).toEqual({
      puzzle: JSON.parse(rows.definition),
      repeatKey: rows.repeatKey,
    });
  });

  it.each(rows.plays)("reads saved progress $progress and its outcome, which the rules work out the same", (play) => {
    const outcome = JSON.parse(play.outcome);
    expect(readStoredPlay(game, rows.definition, play)).toEqual({
      progress: JSON.parse(play.progress),
      outcome,
      workedOutOutcome: outcome,
    });
  });
});
