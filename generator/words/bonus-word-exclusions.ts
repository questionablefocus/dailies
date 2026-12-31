/**
 * What keeps a word out of Wordsmith's bonus words, beyond the lists themselves. The bonus words come from a large
 * dictionary that nobody curated, and a published puzzle's bonus words can never be taken back, so every blocked word
 * is left out in all its forms, and so is any word containing strong profanity.
 */

/**
 * Profanity that turns up inside longer words ("horseshit"), where no list of single words or their forms catches it.
 * No bonus word may contain one.
 */
export const BONUS_WORD_BLOCKED_STEMS = [
  "bitch",
  "cocksuck",
  "cunt",
  "fuck",
  "nigga",
  "nigger",
  "piss",
  "shit",
  "slut",
  "whore",
];

export function containsBlockedStem(word: string): boolean {
  return BONUS_WORD_BLOCKED_STEMS.some((stem) => word.includes(stem));
}

const ENDINGS = "s es d ed ing er ers est y ly ish ism isms ist ists ry al ness nesses ess esses".split(" ");
const ENDINGS_AFTER_DROPPED_E = "ing ish y ism ist ists al er ers".split(" ");
// "-ies", "-ied" and "-ier" come from the "-ie" spelling ("hussie" + "s", "d", or "er" after its dropped "e").
const ENDINGS_AFTER_Y_TO_I = "iest ily iness ish ified ify ifies ifying".split(" ");
const ENDINGS_AFTER_UM = ["a", "al"];
const ENDINGS_AFTER_US = ["i"];
const ENDINGS_AFTER_IS = ["es"];
const ENDINGS_AFTER_A = ["ae", "ar", "ate"];
const ENDINGS_AFTER_DOUBLED_CONSONANT = ["ed", "ing", "er", "ers", "y", "ies", "ier", "iest"];

/**
 * The word and the forms a blocked word takes, in each of its spellings ending "-y", "-ie" or "-ey" ("chippy",
 * "chippie"): regular endings ("whores"), a dropped "e" ("raping", "groper"), "y" turned into "i" ("hussies",
 * "sissified"), Latin "-um", "-us" and "-a" ("scrota", "scrotal", "succubi", "cloacae"), Greek "-is" ("metastases") and a doubled last consonant
 * ("gypped", "crappy"). Some forms aren't words; they're only compared with real words.
 */
export function formsOf(word: string): string[] {
  return [...new Set(spellingsOf(word).flatMap(formsOfSpelling))];
}

function spellingsOf(word: string): string[] {
  const stem = /^(.+?)(ie|ey|y)$/.exec(word)?.[1];
  return stem === undefined ? [word] : [word, `${stem}y`, `${stem}ie`, `${stem}ey`];
}

function formsOfSpelling(word: string): string[] {
  const forms = new Set([word]);
  const addEndings = (stem: string, endings: readonly string[]) => {
    for (const ending of endings) forms.add(stem + ending);
  };
  const last = word.at(-1) ?? "";
  addEndings(word, ENDINGS);
  if (last === "e") addEndings(word.slice(0, -1), ENDINGS_AFTER_DROPPED_E);
  if (last === "y") addEndings(word.slice(0, -1), ENDINGS_AFTER_Y_TO_I);
  if (last === "a") addEndings(word.slice(0, -1), ENDINGS_AFTER_A);
  if (word.endsWith("um")) addEndings(word.slice(0, -2), ENDINGS_AFTER_UM);
  if (word.endsWith("us")) addEndings(word.slice(0, -2), ENDINGS_AFTER_US);
  if (word.endsWith("is")) addEndings(word.slice(0, -2), ENDINGS_AFTER_IS);
  if (/[bcdfgjklmnpqrstvz]/.test(last)) addEndings(word + last, ENDINGS_AFTER_DOUBLED_CONSONANT);
  return [...forms];
}
