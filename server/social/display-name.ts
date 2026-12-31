/** The most graphemes (what a reader counts as characters) a name can have. */
export const MOST_NAME_CHARACTERS = 20;

/**
 * The most UTF-16 code units a typed name can have before anything else is checked, so a huge one is refused
 * cheaply: room for 20 characters in any script, even with their marks.
 */
export const MOST_TYPED_NAME_LENGTH = 240;

/** The most code points a name can have, so a few graphemes built from very many marks can't make a long name. */
const MOST_NAME_CODE_POINTS = 60;

/**
 * The most marks one character can carry: Vietnamese needs 2, an Indic conjunct with its vowel sign and nasal mark 4,
 * and more stack over the rows above. (Rows listing names clip their height too.)
 */
const MOST_MARKS_PER_CHARACTER = 4;

const MARK = /\p{M}/gu;

/** Curly apostrophes, which phones type for ', and the modifier letter apostrophe: stored as '. */
const APOSTROPHES = /[\u2018\u2019\u02BC]/g;

/** Letters, marks and digits in any script, the joiners some scripts need inside words, spaces and `' . - _`. */
const ALLOWED_CHARACTERS = /^(?:[\p{L}\p{M}\p{N} '.\-_]|\u200C|\u200D)+$/u;

const JOINERS = /[\u200C\u200D]/g;

/**
 * A joiner out of place: either joiner must follow a letter (a letter's marks count as part of it) and come before
 * another; a zero-width joiner may also end a word after a mark, as older Malayalam and Bengali spellings end words
 * with a virama and a joiner ("മോഹന്\u200D").
 */
const STRAY_JOINER = /(?<![\p{L}\p{M}])[\u200C\u200D]|\u200C(?![\p{L}\p{M}])|(?<!\p{M})\u200D(?![\p{L}\p{M}])/u;

/**
 * Characters that draw nothing, such as Hangul fillers and variation selectors, which would make a blank name, and
 * enclosing marks, which draw a keycap or a circle round a letter.
 */
const INVISIBLE_OR_ENCLOSING = /\p{Default_Ignorable_Code_Point}|\p{Me}/u;

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export type NameCheck = { ok: true; name: string } | { ok: false; problem: string };

const ONLY_ALLOWED_CHARACTERS = "Use letters, numbers, spaces and ' . - _ only.";
const TOO_LONG = `Use at most ${MOST_NAME_CHARACTERS} characters.`;

/**
 * Checks a name someone typed to be shown to the people they follow and who follow them, and tidies it: NFC, trimmed,
 * inner runs of spaces made one, curly apostrophes made '. Never an email address, so no `@`, and never blank. Not
 * unique.
 */
export function checkDisplayName(typed: string): NameCheck {
  if (typed.length > MOST_TYPED_NAME_LENGTH) return { ok: false, problem: TOO_LONG };
  const name = typed.normalize("NFC").trim().replace(/\s+/g, " ").replace(APOSTROPHES, "'");
  if (name === "") return { ok: false, problem: "Choose a name." };
  if (name.includes("@")) return { ok: false, problem: "A name can't have an @, so it's never an email address." };
  if (
    !ALLOWED_CHARACTERS.test(name) ||
    STRAY_JOINER.test(name) ||
    INVISIBLE_OR_ENCLOSING.test(name.replace(JOINERS, ""))
  ) {
    return { ok: false, problem: ONLY_ALLOWED_CHARACTERS };
  }
  if (!LETTER_OR_DIGIT.test(name)) return { ok: false, problem: "Use at least one letter or number." };
  if ([...name].length > MOST_NAME_CODE_POINTS) return { ok: false, problem: TOO_LONG };
  const characters = graphemesOf(name);
  if (characters.length > MOST_NAME_CHARACTERS) return { ok: false, problem: TOO_LONG };
  if (characters.some((character) => (character.match(MARK)?.length ?? 0) > MOST_MARKS_PER_CHARACTER)) {
    return { ok: false, problem: "Use fewer marks on each letter." };
  }
  return { ok: true, name };
}

/** The name the name step suggests: the first word of the account's name, if it makes a name, and blank otherwise. */
export function suggestedDisplayName(accountName: string | null): string {
  const firstWord = accountName?.trim().split(/\s+/)[0] ?? "";
  const check = checkDisplayName(firstWord);
  return check.ok ? check.name : "";
}

function graphemesOf(text: string): string[] {
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), ({ segment }) => segment);
}

/** A refused name to put back in the box, unless it's too long to be anyone's, when the box starts empty. */
export function nameToShowBack(typed: string): string {
  return typed.length > MOST_TYPED_NAME_LENGTH ? "" : typed;
}
