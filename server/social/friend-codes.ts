/** Friend codes and public IDs are written with these 32 characters: no 0, O, 1 or I, so a code reads out easily. */
export const FRIEND_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const FRIEND_CODE_LENGTH = 5;

/** A whole friend code: 5 characters from the alphabet. */
export const FRIEND_CODE_PATTERN = new RegExp(`^[${FRIEND_CODE_ALPHABET}]{${FRIEND_CODE_LENGTH}}$`);

const PUBLIC_ID_LENGTH = 16;

/** The most characters a typed code can have, spaces and dashes included: longer is refused before it's read. */
export const MOST_TYPED_CODE_LENGTH = 20;

export type TypedCode = { kind: "empty" } | { kind: "not-a-code" } | { kind: "code"; code: string };

/**
 * A code as someone typed it, upper-cased with spaces and dashes dropped: nothing at all, something that can't be a
 * friend code (so nothing is looked up for it), or a code.
 */
export function readTypedCode(typed: string): TypedCode {
  if (typed.length > MOST_TYPED_CODE_LENGTH) return { kind: "not-a-code" };
  const code = typed.toUpperCase().replace(/[\s-]/g, "");
  if (code === "") return { kind: "empty" };
  return FRIEND_CODE_PATTERN.test(code) ? { kind: "code", code } : { kind: "not-a-code" };
}

/** A new random friend code, never worked out from the account: one of about 33.5 million. */
export function newFriendCode(): string {
  return randomCharacters(FRIEND_CODE_LENGTH);
}

/** A new random public ID, how pages name a person: never the account ID or the code. */
export function newPublicId(): string {
  return randomCharacters(PUBLIC_ID_LENGTH);
}

/** Random characters from the alphabet: 32 divides 256, so taking each byte modulo 32 favours none. */
function randomCharacters(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => FRIEND_CODE_ALPHABET[byte % FRIEND_CODE_ALPHABET.length]).join("");
}
