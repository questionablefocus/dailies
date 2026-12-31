import { describe, expect, it } from "vitest";

import { type GameSlug, games } from "./catalog";
import { gameRules, publicDefinitionFor } from "./rules";
import { solvingMoves as sudokuSolvingMoves } from "./sudoku/test-puzzles";

/** A Wordsmith puzzle as `anagram@1` stored it, before goal words and bonus words. */
const ANAGRAM_DEFINITION =
  '{"letters":["a","l","n","o","p","t","u"],"words":["allot","alto","annual","annul","anon","appal","appall",' +
  '"aunt","auto","loan","loll","loon","loop","loot","lull","noon","noun","null","onto","opal","output","pall",' +
  '"pant","papa","papal","plan","plant","platoon","plop","plot","poll","pollutant","polo","pontoon","pool",' +
  '"potato","pout","pull","pulp","punt","putt","tall","talon","tattoo","taunt","taut","toll","tonal","tool",' +
  '"toot","total","tout","tuna","unto","upon"],"pangrams":["pollutant"],"maxScore":143}';

/**
 * Rows as the code before the shared rules contract stored them (puzzles from `word-guess@1` and `anagram@1`, plays
 * saved through the API), copied verbatim from a database it wrote. Production holds rows of exactly these shapes, so
 * every one must still read back the same. Target's, Sum Strike's, Sudoku's and Number Cross's rows are the shapes they launched with, so
 * they stay readable too.
 * Target's plays from before banking was removed read as the rules read them now (`readsAs`): solved by their last try,
 * or not yet solved. Wordsmith's plays from before goal words read with their goal progress (none of these found a goal
 * word), worked out the same from their progress, and its puzzle from before bonus words reads with none
 * (`definitionReadsAs`).
 */
interface StoredRows {
  definition: string;
  definitionReadsAs?: unknown;
  repeatKey: string;
  plays: StoredPlay[];
}

const storedRows: Record<GameSlug, StoredRows> = {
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
    definition: ANAGRAM_DEFINITION,
    definitionReadsAs: { ...JSON.parse(ANAGRAM_DEFINITION), bonusWords: [] },
    repeatKey: "alnoptu",
    plays: [
      {
        progress: '{"foundWords":["alto"]}',
        outcome: '{"words":1,"score":1,"milestone":"warming-up","pangramsFound":0}',
        readsAs: {
          progress: { foundWords: ["alto"], bonusWords: [] },
          outcome: {
            words: 1,
            score: 1,
            milestone: "warming-up",
            pangramsFound: 0,
            goalWordsFound: 0,
            bonusWordsFound: 0,
          },
        },
      },
      {
        progress: '{"foundWords":["alto","anon","aunt","auto","loan","loll","loon","loop","loot"]}',
        outcome: '{"words":9,"score":9,"milestone":"getting-going","pangramsFound":0}',
        readsAs: {
          progress: {
            foundWords: ["alto", "anon", "aunt", "auto", "loan", "loll", "loon", "loop", "loot"],
            bonusWords: [],
          },
          outcome: {
            words: 9,
            score: 9,
            milestone: "getting-going",
            pangramsFound: 0,
            goalWordsFound: 0,
            bonusWordsFound: 0,
          },
        },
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
        readsAs: { progress: { started: true, steps: [] }, outcome: { solved: false, numbersUsed: null, par: 3 } },
      },
      {
        progress:
          '{"tries":[[{"left":0,"operator":"+","right":1}],[{"left":2,"operator":"+","right":3},' +
          '{"left":0,"operator":"*","right":1},{"left":7,"operator":"+","right":4}]],"revealed":false}',
        outcome: '{"revealed":false,"tries":2,"par":3,"solved":true,"numbersUsed":3,"closestAway":0}',
        readsAs: {
          progress: {
            started: true,
            steps: [
              { left: 2, operator: "+", right: 3 },
              { left: 0, operator: "*", right: 1 },
              { left: 7, operator: "+", right: 4 },
            ],
          },
          outcome: { solved: true, numbersUsed: 3, par: 3 },
        },
      },
      {
        progress: '{"started":true,"steps":[]}',
        outcome: '{"solved":false,"numbersUsed":null,"par":3}',
      },
      {
        progress: '{"started":true,"steps":[{"left":0,"operator":"*","right":1},{"left":6,"operator":"+","right":4}]}',
        outcome: '{"solved":true,"numbersUsed":3,"par":3}',
      },
    ],
  },
  "sum-strike": {
    definition:
      '{"grid":[[3,8,1,7,2,6,4],[5,2,9,1,4,7,3],[6,4,2,8,5,1,9],[1,7,3,5,9,2,8],[9,1,6,4,3,8,2],[2,5,8,3,7,' +
      '4,6],[4,6,7,2,1,9,5]],"solution":[[true,false,true,true,true,false,true],[true,true,false,true,true,' +
      "true,false],[false,true,true,false,true,true,true],[true,true,true,true,false,true,true],[true,false" +
      ",true,true,true,true,false],[true,true,false,true,true,false,true],[false,true,true,false,true,true," +
      "true]]}",
    repeatKey: "3817264529147364285191735928916438225837464672195 1011101110111001101111111011101111011011010110111",
    plays: [
      {
        progress: '{"moves":[{"action":"strike","cell":[0,1]}]}',
        outcome: '{"solved":false,"mistakes":0,"restarts":0}',
      },
      {
        progress:
          '{"moves":[{"action":"strike","cell":[0,1]},{"action":"circle","cell":[3,3]},{"action":"strike","cell":[0,0]}]}',
        outcome: '{"solved":false,"mistakes":1,"restarts":0}',
      },
      {
        progress:
          '{"moves":[{"action":"strike","cell":[0,0]},{"action":"strike","cell":[3,3]},{"action":"strike","cell' +
          '":[6,6]},{"action":"restart"},{"action":"strike","cell":[0,1]},{"action":"strike","cell":[0,5]},{"ac' +
          'tion":"strike","cell":[1,2]},{"action":"strike","cell":[1,6]},{"action":"strike","cell":[2,0]},{"act' +
          'ion":"strike","cell":[2,3]},{"action":"strike","cell":[3,4]},{"action":"strike","cell":[4,1]},{"acti' +
          'on":"strike","cell":[4,6]},{"action":"strike","cell":[5,2]},{"action":"strike","cell":[5,5]},{"actio' +
          'n":"strike","cell":[6,0]},{"action":"strike","cell":[6,3]}]}',
        outcome: '{"solved":true,"mistakes":0,"restarts":1}',
      },
    ],
  },
  sudoku: {
    definition:
      '{"givens":"530070000600195000098000060800060003400803001700020006060000280000419005000080079",' +
      '"solution":"534678912672195348198342567859761423426853791713924856961537284287419635345286179",' +
      '"difficulty":"hard"}',
    repeatKey: "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
    plays: [
      {
        progress: '{"moves":[{"action":"place","cell":2,"digit":4}]}',
        outcome: '{"solved":false,"difficulty":"hard"}',
      },
      {
        progress:
          '{"moves":[{"action":"note","cell":2,"digit":1},{"action":"note","cell":2,"digit":4},{"action":"place",' +
          '"cell":2,"digit":5},{"action":"clear","cell":2},{"action":"place","cell":3,"digit":6},{"action":"undo"}]}',
        outcome: '{"solved":false,"difficulty":"hard"}',
      },
      {
        progress: JSON.stringify({ moves: sudokuSolvingMoves }),
        outcome: '{"solved":true,"difficulty":"hard"}',
      },
    ],
  },
  "number-cross": {
    definition:
      '{"size":"small","grid":[[12,"*",2,"=",24],[null,null,"+",null,"*"],[null,null,46,null,3],' +
      '[null,null,"=",null,"="],[null,null,48,null,72]],"blanks":[[0,0],[0,2],[2,4]]}',
    repeatKey: "small ?12*?2=24 ..+.* ..46.?3 ..=.= ..48.72",
    plays: [
      {
        progress: '{"moves":[{"action":"place","cell":[2,4],"number":3},{"action":"place","cell":[0,0],"number":2}]}',
        outcome: '{"solved":false,"mistakes":1,"restarts":0,"size":"small"}',
      },
      {
        progress:
          '{"moves":[{"action":"place","cell":[0,0],"number":2},{"action":"place","cell":[0,0],"number":3},' +
          '{"action":"place","cell":[0,2],"number":12},{"action":"restart"},{"action":"place","cell":[2,4],' +
          '"number":3},{"action":"place","cell":[0,2],"number":2},{"action":"place","cell":[0,0],"number":12}]}',
        outcome: '{"solved":true,"mistakes":0,"restarts":1,"size":"small"}',
      },
    ],
  },
};

/** A Wordsmith puzzle with bonus words (`anagram@4`) and plays of it, as the code that added them stores them. */
const wordsmithWithBonusWords: StoredRows = {
  definition:
    '{"letters":["d","f","g","i","m","n","w"],"words":["digging","dimming","dining","dinning","find","finding",' +
    '"fining","gigging","ginning","inning","midwifing","miming","mind","minding","mining","wigging","wind","winding",' +
    '"wing","winging","wining","winning"],"pangrams":["midwifing"],"maxScore":133,"bonusWords":["indign","miff",' +
    '"miffing","mini","minim","wingding"],"goalWords":["mind","find","wind","wing","mining","wining","dimming"]}',
  repeatKey: "dfgimnw",
  plays: [
    {
      progress: '{"foundWords":[],"bonusWords":["miff"]}',
      outcome:
        '{"words":0,"score":0,"milestone":"warming-up","pangramsFound":0,"goalWordsFound":0,"bonusWordsFound":1}',
    },
    {
      progress: '{"foundWords":["mind","miming"],"bonusWords":["miff","wingding"]}',
      outcome:
        '{"words":2,"score":7,"milestone":"getting-going","pangramsFound":0,"goalWordsFound":1,"bonusWordsFound":2}',
    },
  ],
};

const storedRowsByVersion: [string, GameSlug, StoredRows][] = [
  ...games.map(({ slug }): [string, GameSlug, StoredRows] => [slug, slug, storedRows[slug]]),
  ["anagram@4", "anagram", wordsmithWithBonusWords],
];

interface StoredPlay {
  progress: string;
  outcome: string;
  /** How the rules read the play now, when that isn't as it was stored. */
  readsAs?: { progress: unknown; outcome: unknown };
}

/** Reads a stored definition with its game's rules, and its repeat key. */
function readStoredPuzzle<G extends GameSlug>(game: G, definition: string) {
  const rules = gameRules[game];
  const puzzle = rules.parsePuzzle(JSON.parse(definition));
  return { puzzle, repeatKey: puzzle && rules.repeatKeyOf(puzzle) };
}

/** Reads a stored play with its game's rules, and the outcome the rules work out from its progress. */
function readStoredPlay<G extends GameSlug>(game: G, definition: string, play: StoredPlay) {
  const rules = gameRules[game];
  const puzzle = publicDefinitionFor(game, JSON.parse(definition));
  if (puzzle === undefined) throw new Error(`The stored ${game} definition doesn't parse`);
  const progress = rules.parseStoredProgress(puzzle, JSON.parse(play.progress));
  return {
    progress,
    outcome: rules.parseOutcome(JSON.parse(play.outcome)),
    workedOutOutcome: progress && rules.outcomeOf(puzzle, progress),
  };
}

describe.each(storedRowsByVersion)("%s data stored by earlier code", (_, game, rows) => {
  it("reads its puzzle definitions, with the repeat key migration 0002 gave them", () => {
    expect(readStoredPuzzle(game, rows.definition)).toEqual({
      puzzle: rows.definitionReadsAs ?? JSON.parse(rows.definition),
      repeatKey: rows.repeatKey,
    });
  });

  it.each(rows.plays)("reads saved progress $progress and its outcome, which the rules work out the same", (play) => {
    const { progress, outcome } = play.readsAs ?? {
      progress: JSON.parse(play.progress),
      outcome: JSON.parse(play.outcome),
    };
    expect(readStoredPlay(game, rows.definition, play)).toEqual({ progress, outcome, workedOutOutcome: outcome });
  });
});
