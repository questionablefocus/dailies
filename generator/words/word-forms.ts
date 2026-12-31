/**
 * The forms a word takes with an ending, used to keep a word out in all its forms: out of Wordsmith's bonus words, and
 * out of its goal words for a word never the day's Guesswork word.
 */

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
 * The word and the forms it takes with one ending, in each of its spellings ending "-y", "-ie" or "-ey" ("chippy",
 * "chippie"): regular endings ("whores"), a dropped "e" ("raping", "groper"), "y" turned into "i" ("hussies",
 * "sissified"), Latin "-um", "-us" and "-a" ("scrota", "scrotal", "succubi", "cloacae"), Greek "-is" ("metastases")
 * and a doubled last consonant ("gypped", "crappy"). Some forms aren't words; they're only compared with real words.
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
