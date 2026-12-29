import { describe, expect, it } from "vitest";

import { gameBySlug, type GameSlug, games } from "./catalog";

/**
 * Rows as the code before the shared rules contract stored them (puzzles from `word-guess@1` and `anagram@1`, plays
 * saved through the API), copied verbatim from a database it wrote. Production holds rows of exactly these shapes, so
 * every one must still read back the same.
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
};

describe.each(games.map((game) => game.slug))("%s data stored by earlier code", (game) => {
  const { rules } = gameBySlug[game];
  const rows = storedRows[game];

  it("reads its puzzle definitions, with the repeat key migration 0002 gave them", () => {
    const puzzle = rules.parsePuzzle(JSON.parse(rows.definition));

    expect(puzzle).toEqual(JSON.parse(rows.definition));
    expect(puzzle && rules.repeatKeyOf(puzzle)).toBe(rows.repeatKey);
  });

  it.each(rows.plays)("reads saved progress $progress and its outcome, which the rules work out the same", (play) => {
    const puzzle = rules.parsePuzzle(JSON.parse(rows.definition));
    if (!puzzle) throw new Error("The stored definition doesn't parse");

    const progress = rules.parseStoredProgress(puzzle, JSON.parse(play.progress));
    const outcome = rules.parseOutcome(JSON.parse(play.outcome));

    expect(progress).toEqual(JSON.parse(play.progress));
    expect(outcome).toEqual(JSON.parse(play.outcome));
    expect(progress && rules.outcomeOf(puzzle, progress)).toEqual(outcome);
  });
});
