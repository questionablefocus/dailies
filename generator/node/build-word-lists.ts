/**
 * Rebuilds the word lists in `data/words/` from their upstream sources.
 * Run with `pnpm words:build`. Sources are downloaded once into
 * `node_modules/.cache/word-sources/` and checked against pinned hashes,
 * so the output is reproducible. See `data/words/README.md`.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { isSortedAndUnique } from "../sorted";
import { containsBlockedStem } from "../words/bonus-word-exclusions";
import { formatSpellingPairs, parseSpellingPairs, type SpellingPair } from "../words/spelling-pairs";
import { parseVarcon, type Varcon } from "../words/varcon";
import { formsOf } from "../words/word-forms";
import { ANAGRAM_AMERICAN_SPELLINGS_FILE, ANAGRAM_SPELLING_PAIRS_FILE, loadExcludedAnswers } from "./load-word-lists";

interface Source {
  fileName: string;
  url: string;
  sha256: string;
}

const sources = {
  scowl: {
    fileName: "scowl-2020.12.07.tar.gz",
    url: "https://downloads.sourceforge.net/project/wordlist/SCOWL/2020.12.07/scowl-2020.12.07.tar.gz",
    sha256: "5587667caa20c4891390c2d42dbb4d5c4c3f41bee77af1457ece3ba23fb859cc",
  },
  twelveDicts: {
    fileName: "12dicts-6.0.2.zip",
    url: "https://downloads.sourceforge.net/project/wordlist/12Dicts/6.0/12dicts-6.0.2.zip",
    sha256: "64ac1d35acb66b550c7ebc56e080b62e0bad8f5984d72059dc2e05ac48780e52",
  },
  enable: {
    fileName: "enable1.txt",
    url: "https://raw.githubusercontent.com/dolph/dictionary/233d25a56b9ac8bef906916ccf091a976995cce0/enable1.txt",
    sha256: "3f16130220645692ed49c7134e24a18504c2ca55b3c012f7290e3e77c63b1a89",
  },
  blockedWords: {
    fileName: "ldnoobw-en.txt",
    url: "https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/5faf2ba42d7b1c0977169ec3611df25a3c08eb13/en",
    sha256: "af851ecef1d5f212caba17339b12ac39cc2fef7d78c74876f67237644fcee8bd",
  },
  profaneWords: {
    fileName: "profane-words.json",
    url: "https://raw.githubusercontent.com/zautumnz/profane-words/5640f4b87c2bc1f47996637c4670facaefefc1b6/words.json",
    sha256: "d5c219eb74e02a0b790ac3f1e3d6579c69a174347fb87f019f2fa8b78be336a4",
  },
  varcon: {
    fileName: "varcon-2020.12.07.tar.gz",
    url: "https://downloads.sourceforge.net/project/wordlist/VarCon/2020.12.07/varcon-2020.12.07.tar.gz",
    sha256: "3b0720c5718008f37c02658a83d51d5598dd86531f0a2206d410c854006cb184",
  },
  profanityList: {
    fileName: "profanity-list-en.json",
    url: "https://raw.githubusercontent.com/dsojevic/profanity-list/c27924319aa9bd6f917e3782b4f4b6604a50b652/en.json",
    sha256: "bcf8bfc09dd3f7480972cb041a4cba291a6ff16a6fbf29022d5d679e3c39502c",
  },
} satisfies Record<string, Source>;

/** SCOWL size levels: 35 is "small" (common words), 70 is "large" (most dictionary words). */
const ANAGRAM_DICTIONARY_MAX_SCOWL_LEVEL = 35;
/** Wordsmith bonus words go up to "large": valid but less common words, short of 80's rarely seen ones. */
const ANAGRAM_BONUS_MAX_SCOWL_LEVEL = 70;
const GUESS_LIST_MAX_SCOWL_LEVEL = 80;
/** 12dicts frequency tiers run from 1 (most frequent) to 21. */
const ANSWER_MAX_FREQUENCY_TIER = 18;
const ANSWER_MAX_SCOWL_LEVEL = 50;

const SCOWL_LEVELS = [10, 20, 35, 40, 50, 55, 60, 70, 80];
const SCOWL_SPELLINGS = ["english", "american", "british"];

const repoRoot = join(import.meta.dirname, "..", "..");
const outputDir = join(repoRoot, "data", "words");
const cacheDir = join(repoRoot, "node_modules", ".cache", "word-sources");

const LOWERCASE_WORD = /^[a-z]+$/;

async function main(): Promise<void> {
  mkdirSync(cacheDir, { recursive: true });
  const scowlDir = await downloadAndExtract(sources.scowl, (archive) => {
    execFileSync("tar", ["-xzf", archive, "-C", cacheDir]);
    return join(cacheDir, "scowl-2020.12.07", "final");
  });
  const twelveDictsDir = await downloadAndExtract(sources.twelveDicts, (archive) => {
    const target = join(cacheDir, "12dicts-6.0.2");
    execFileSync("unzip", ["-oq", archive, "-d", target]);
    return target;
  });
  const varconFile = await downloadAndExtract(sources.varcon, (archive) => {
    execFileSync("tar", ["-xzf", archive, "-C", cacheDir]);
    return join(cacheDir, "varcon-2020.12.07", "varcon.txt");
  });
  const varcon = parseVarcon(readFileSync(varconFile, "latin1"));
  const enable = new Set(readWords(await download(sources.enable)));
  const blocklistFile = await download(sources.blockedWords);
  const isBlocked = createBlockedWordCheck(blocklistFile);
  const isAllowed = (word: string) => enable.has(word) && !isBlocked(word);
  const excludedAnswers = new Set(loadExcludedAnswers());
  const isAllowedAnswer = (word: string) => isAllowed(word) && !excludedAnswers.has(word);

  const answers = buildAnswers(twelveDictsDir, scowlDir, isAllowedAnswer, varcon);
  const guesses = buildGuesses(scowlDir, enable, isBlocked, answers);
  const commonWords = buildAnagramDictionary(scowlDir, isAllowed);
  const { dictionary, bonusWords, spellingPairs } = buildAnagramWordLists({
    scowl: readScowlWords(scowlDir, SCOWL_SPELLINGS, ANAGRAM_BONUS_MAX_SCOWL_LEVEL, "words"),
    enable,
    commonWords,
    properNames: readScowlProperNames(scowlDir),
    neverAllowed: createFormsCheck([...readWords(blocklistFile), ...readWords(join(outputDir, "excluded.txt"))]),
    leftOut: createLeftOutCheck([
      ...readWords(join(outputDir, "excluded-bonus-words.txt")),
      ...readProfaneWords(await download(sources.profaneWords), await download(sources.profanityList)),
    ]),
    britishSpellings: varcon.pairs,
    // SCOWL files a few British spellings ("maths") as abbreviations.
    commonBritishSpellings: new Set([
      ...readScowlWords(scowlDir, ["english", "british"], ANAGRAM_DICTIONARY_MAX_SCOWL_LEVEL, "words"),
      ...readScowlWords(scowlDir, ["british"], ANAGRAM_DICTIONARY_MAX_SCOWL_LEVEL, "abbreviations"),
    ]),
    handPicked: {
      rescued: readHandPickedWords("anagram-rescued-bonus-words.txt"),
      added: readHandPickedWords("anagram-added-words.txt"),
      promoted: readHandPickedWords("anagram-promoted-words.txt"),
    },
  });

  writeWordList("word-guess-answers.txt", answers);
  writeWordList("word-guess-guesses.txt", guesses);
  writeWordList("anagram-dictionary.txt", dictionary);
  writeWordList("anagram-bonus-words.txt", bonusWords);
  writeFileSync(join(outputDir, ANAGRAM_SPELLING_PAIRS_FILE), formatSpellingPairs(spellingPairs));
  console.log(`${ANAGRAM_SPELLING_PAIRS_FILE}: ${spellingPairs.length} pairs`);
  writeWordList(
    ANAGRAM_AMERICAN_SPELLINGS_FILE,
    dictionary.filter((word) => varcon.americanOnly.has(word)),
  );
}

/**
 * Familiar 5-letter base forms (no plurals or past tenses), most frequent first, in British spelling: a frequent word
 * spelled only the American way takes its British spelling instead ("fiber" gives "fibre", "odor" gives "odour"), as
 * does an American spelling Britain uses only in a rarer sense (`word-guess-answer-spellings.txt`: "meter", a gas
 * meter in Britain, gives "metre"), so no answer is a spelling British players would call wrong.
 */
function buildAnswers(
  twelveDictsDir: string,
  scowlDir: string,
  isAllowed: (word: string) => boolean,
  { pairs, americanOnly }: Varcon,
): string[] {
  const commonSpellings = readScowlWords(scowlDir, ["english", "british"], ANSWER_MAX_SCOWL_LEVEL, "words");
  const answerSpellings = parseSpellingPairs(readFileSync(join(outputDir, "word-guess-answer-spellings.txt"), "utf8"));
  requireEvery(
    "word-guess-answer-spellings.txt",
    answerSpellings.map((pair) => `${pair.american} ${pair.british}`),
    "VarCon pairs",
    (line) => pairs.some(({ american, british }) => `${american} ${british}` === line),
  );
  const britishSpellingsOf = (word: string) => {
    const override = answerSpellings.filter(({ american }) => american === word);
    if (override.length > 0) return override.map(({ british }) => british);
    if (!americanOnly.has(word)) return [];
    return pairs.filter(({ american }) => american === word).map(({ british }) => british);
  };
  const lemmas = readFrequentLemmas(join(twelveDictsDir, "Lemmatized", "2+2+3frq.txt"), ANSWER_MAX_FREQUENCY_TIER);
  const inBritishSpelling = lemmas.flatMap((word) => {
    const british = britishSpellingsOf(word);
    return british.length > 0 ? british : [word];
  });
  return [...new Set(inBritishSpelling)].filter(
    (word) => word.length === 5 && commonSpellings.has(word) && isAllowed(word),
  );
}

/** Every reasonable 5-letter word, including inflections and less common words. */
function buildGuesses(
  scowlDir: string,
  enable: Set<string>,
  isBlocked: (word: string) => boolean,
  answers: string[],
): string[] {
  const scowl = readScowlWords(scowlDir, SCOWL_SPELLINGS, GUESS_LIST_MAX_SCOWL_LEVEL, "words");
  const candidates = new Set([...enable, ...scowl, ...answers]);
  return [...candidates].filter((word) => word.length === 5 && !isBlocked(word));
}

/** Common words of 4+ letters, in any of the main English spellings. */
function buildAnagramDictionary(scowlDir: string, isAllowed: (word: string) => boolean): string[] {
  const scowl = readScowlWords(scowlDir, SCOWL_SPELLINGS, ANAGRAM_DICTIONARY_MAX_SCOWL_LEVEL, "words");
  return [...scowl].filter((word) => word.length >= 4 && isAllowed(word));
}

interface AnagramWordSources {
  /** SCOWL's words up to the bonus words' size. */
  scowl: ReadonlySet<string>;
  enable: ReadonlySet<string>;
  /** The dictionary's common words, from SCOWL up to its own size. */
  commonWords: readonly string[];
  /** Proper names, trademarks and abbreviations, lowercased. */
  properNames: ReadonlySet<string>;
  /** Any form of a word in the LDNOOBW blocklist or `excluded.txt`: never allowed, whatever the hand-picked lists say. */
  neverAllowed: (word: string) => boolean;
  /** Any form of a word in `excluded-bonus-words.txt` or the profanity lists, or a word containing strong profanity. */
  leftOut: (word: string) => boolean;
  /** Preferred British and American spellings of the same word, from VarCon. */
  britishSpellings: readonly SpellingPair[];
  /** SCOWL's common words up to the dictionary's size, in any spelling Britain uses. */
  commonBritishSpellings: ReadonlySet<string>;
  handPicked: HandPickedWords;
}

/** The three hand-picked Wordsmith lists in `data/words/`. */
interface HandPickedWords {
  /** Everyday words only a proper name or a left-out word's forms catch: bonus words after all. */
  rescued: readonly string[];
  /** Everyday words ENABLE lacks: scoring words. */
  added: readonly string[];
  /** Bonus words common enough to score. */
  promoted: readonly string[];
}

/**
 * The Wordsmith dictionary and bonus words. Bonus word candidates are SCOWL's words up to size 70 that fit a puzzle (4+
 * letters, at most 7 different ones), are in ENABLE, and are neither a proper name nor never allowed nor left out;
 * leaving out a borderline word costs nothing, while accepting a slur can't be undone once published. The dictionary
 * is the common words plus the added and promoted words; the bonus words are the candidates and the rescued words
 * not in it. Fails the build if a hand-picked word isn't what its list says, so a slip can't reach a puzzle.
 */
function buildAnagramWordLists({
  scowl,
  enable,
  commonWords,
  properNames,
  neverAllowed,
  leftOut,
  britishSpellings,
  commonBritishSpellings,
  handPicked,
}: AnagramWordSources) {
  requireSortedUniqueAndApart(handPicked);
  const common = new Set(commonWords);
  const candidates = [...scowl].filter(
    (word) => fitsAPuzzle(word) && enable.has(word) && !properNames.has(word) && !neverAllowed(word) && !leftOut(word),
  );
  const isCandidate = new Set(candidates);
  requireEvery(
    "anagram-promoted-words.txt",
    handPicked.promoted,
    "bonus words that pass every filter",
    (word) => isCandidate.has(word) && !common.has(word),
  );
  requireEvery(
    "anagram-added-words.txt",
    handPicked.added,
    "inoffensive words of 4+ letters ENABLE lacks",
    (word) => word.length >= 4 && !enable.has(word) && !neverAllowed(word) && !leftOut(word),
  );
  requireEvery(
    "anagram-rescued-bonus-words.txt",
    handPicked.rescued,
    "bonus words caught only as a proper name or a left-out word's form",
    (word) =>
      fitsAPuzzle(word) &&
      scowl.has(word) &&
      enable.has(word) &&
      !common.has(word) &&
      !neverAllowed(word) &&
      (properNames.has(word) || leftOut(word)),
  );
  const scoringWords = new Set([...commonWords, ...handPicked.added, ...handPicked.promoted]);
  const britishWords = britishSpellingsToAdd(
    britishSpellings,
    scoringWords,
    commonBritishSpellings,
    (word) => neverAllowed(word) || leftOut(word),
  );
  const dictionary = [...new Set([...scoringWords, ...britishWords])];
  const inDictionary = new Set(dictionary);
  return {
    dictionary,
    bonusWords: [...candidates, ...handPicked.rescued].filter((word) => !inDictionary.has(word)),
    spellingPairs: spellingPairsIn(britishSpellings, inDictionary),
  };
}

/**
 * The British spellings of scoring words that score too: each preferred British spelling VarCon pairs with a scoring
 * American spelling, if SCOWL lists it among its common words, it has 4+ letters and it isn't offensive.
 */
function britishSpellingsToAdd(
  pairs: readonly SpellingPair[],
  scoringWords: ReadonlySet<string>,
  commonBritishSpellings: ReadonlySet<string>,
  isOffensive: (word: string) => boolean,
): string[] {
  return pairs
    .filter(({ american, british }) => scoringWords.has(american) && commonBritishSpellings.has(british))
    .map(({ british }) => british)
    .filter((british) => british.length >= 4 && !isOffensive(british));
}

/** The pairs whose two spellings are both in the dictionary and could both be in one puzzle. */
function spellingPairsIn(pairs: readonly SpellingPair[], dictionary: ReadonlySet<string>): SpellingPair[] {
  const both = pairs.filter(
    ({ british, american }) =>
      dictionary.has(british) && dictionary.has(american) && fitsAPuzzle(british) && fitsAPuzzle(american),
  );
  return both.toSorted((a, b) => a.american.localeCompare(b.american) || a.british.localeCompare(b.british));
}

/** 4+ letters, with at most 7 different ones: no puzzle can make a word with more. */
function fitsAPuzzle(word: string): boolean {
  return word.length >= 4 && new Set(word).size <= 7;
}

/** Any form of one of the words. */
function createFormsCheck(words: readonly string[]): (word: string) => boolean {
  const forms = new Set(words.flatMap(formsOf));
  return (word) => forms.has(word);
}

/** Any form of one of the words, or any word containing strong profanity. */
function createLeftOutCheck(words: readonly string[]): (word: string) => boolean {
  const isForm = createFormsCheck(words);
  return (word) => isForm(word) || containsBlockedStem(word);
}

/** A hand-picked list's words, failing the build on a line that is neither a comment nor one lowercase word. */
function readHandPickedWords(fileName: string): string[] {
  const lines = readFileSync(join(outputDir, fileName), "utf8")
    .split(/\r?\n/)
    .filter((line) => line !== "" && !line.startsWith("#"));
  const malformed = lines.filter((line) => !LOWERCASE_WORD.test(line));
  if (malformed.length > 0) throw new Error(`${fileName}: not one lowercase word a line: ${malformed.join(", ")}`);
  return lines;
}

/** Fails the build if a hand-picked list names a word that isn't what the list says, such as a typo. */
function requireEvery(fileName: string, words: readonly string[], what: string, isOk: (word: string) => boolean) {
  const wrong = words.filter((word) => !isOk(word));
  if (wrong.length > 0) throw new Error(`${fileName}: not ${what}: ${wrong.join(", ")}`);
}

/** Fails the build unless each hand-picked list is sorted with no repeats, and no word is on two of them. */
function requireSortedUniqueAndApart(lists: HandPickedWords): void {
  for (const [name, words] of Object.entries(lists)) {
    if (!isSortedAndUnique(words)) throw new Error(`The ${name} words' list must be sorted, with no repeats`);
  }
  const onTwo = lists.rescued.filter((word) => lists.added.includes(word) || lists.promoted.includes(word));
  onTwo.push(...lists.added.filter((word) => lists.promoted.includes(word)));
  if (onTwo.length > 0) throw new Error(`Words on two hand-picked lists: ${onTwo.join(", ")}`);
}

function isProperNameFile(name: string): boolean {
  const level = /-(?:proper-names|upper|abbreviations)\.(\d+)$/.exec(name)?.[1];
  return level !== undefined && Number(level) <= ANAGRAM_BONUS_MAX_SCOWL_LEVEL;
}

/**
 * Every word SCOWL lists capitalised (proper names, trademarks such as "Xerox") or as an abbreviation, up to the bonus
 * words' size, lowercased. (Its larger sizes add rare surnames such as "Osprey", which would only drop real words.)
 */
function readScowlProperNames(scowlDir: string): Set<string> {
  const names = new Set<string>();
  for (const file of readdirSync(scowlDir).filter(isProperNameFile)) {
    for (const line of readFileSync(join(scowlDir, file), "latin1").split(/\r?\n/)) {
      const name = line.trim().toLowerCase();
      if (LOWERCASE_WORD.test(name)) names.add(name);
    }
  }
  return names;
}

/** The single words of the two profanity lists: one a JSON array of words, the other of entries whose `match` lists them. */
function readProfaneWords(profaneWordsFile: string, profanityListFile: string): string[] {
  const profaneWords = JSON.parse(readFileSync(profaneWordsFile, "utf8")) as string[];
  const entries = JSON.parse(readFileSync(profanityListFile, "utf8")) as { match: string }[];
  const matches = entries.flatMap((entry) => entry.match.split("|"));
  return [...profaneWords, ...matches]
    .map((word) => word.trim().toLowerCase())
    .filter((word) => LOWERCASE_WORD.test(word));
}

/** SCOWL's kinds of list: words, and abbreviations (where it files a few British spellings, such as "maths"). */
type ScowlListKind = "words" | "abbreviations";

function readScowlWords(scowlDir: string, spellings: string[], maxLevel: number, kind: ScowlListKind): Set<string> {
  const words = new Set<string>();
  for (const spelling of spellings) {
    for (const level of SCOWL_LEVELS.filter((candidate) => candidate <= maxLevel)) {
      const file = join(scowlDir, `${spelling}-${kind}.${level}`);
      if (!existsSync(file)) continue;
      for (const word of readWords(file, "latin1")) words.add(word);
    }
  }
  return words;
}

/**
 * Reads the headwords (lemmas) of the 12dicts frequency list. Headwords are unindented;
 * their inflections are indented beneath them; tiers are separated by "----- N -----".
 */
function readFrequentLemmas(file: string, maxTier: number): string[] {
  const lemmas: string[] = [];
  let tier = 0;
  for (const line of readFileSync(file, "latin1").split(/\r?\n/)) {
    const tierHeading = /^-----\s*(\d+)\s*-----/.exec(line);
    if (tierHeading) {
      tier = Number(tierHeading[1]);
      continue;
    }
    if (tier === 0) continue;
    if (tier > maxTier) break;
    if (LOWERCASE_WORD.test(line)) lemmas.push(line);
  }
  return [...new Set(lemmas)];
}

const INFLECTION_SUFFIXES = ["s", "es", "d", "ed", "ing"];

/**
 * Blocks single words from the LDNOOBW blocklist and the hand-curated `excluded.txt`,
 * plus their simple inflections ("whores", "raped"), except innocent words the
 * inflection rule would catch by mistake, listed in `allowed.txt` ("spices").
 */
function createBlockedWordCheck(blocklistFile: string): (word: string) => boolean {
  const blocked = new Set([...readWords(blocklistFile), ...readWords(join(outputDir, "excluded.txt"))]);
  const allowed = new Set(readWords(join(outputDir, "allowed.txt")));
  const isInflectionOfBlockedWord = (word: string) =>
    INFLECTION_SUFFIXES.some((suffix) => word.endsWith(suffix) && blocked.has(word.slice(0, -suffix.length)));
  return (word) => blocked.has(word) || (isInflectionOfBlockedWord(word) && !allowed.has(word));
}

function readWords(file: string, encoding: BufferEncoding = "utf8"): string[] {
  return readFileSync(file, encoding)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => LOWERCASE_WORD.test(line));
}

function writeWordList(fileName: string, words: string[]): void {
  const sorted = [...new Set(words)];
  sorted.sort();
  writeFileSync(join(outputDir, fileName), `${sorted.join("\n")}\n`);
  console.log(`${fileName}: ${sorted.length} words`);
}

async function downloadAndExtract(source: Source, extract: (archive: string) => string): Promise<string> {
  return extract(await download(source));
}

function sha256Of(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

async function download(source: Source): Promise<string> {
  const target = join(cacheDir, source.fileName);
  if (existsSync(target)) {
    const cachedHash = sha256Of(readFileSync(target));
    if (cachedHash === source.sha256) return target;
    console.warn(`${source.fileName} cached copy has sha256 ${cachedHash}, expected ${source.sha256}; re-downloading`);
    unlinkSync(target);
  }
  console.log(`Downloading ${source.url}`);
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${source.url}`);
  const content = Buffer.from(await response.arrayBuffer());
  const actualHash = sha256Of(content);
  if (actualHash !== source.sha256) {
    throw new Error(`${source.fileName} has sha256 ${actualHash}, expected ${source.sha256}`);
  }
  writeFileSync(target, content);
  return target;
}

await main();
