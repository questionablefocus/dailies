/** Friend codes and public IDs are written with these 32 characters: no 0, O, 1 or I, so a code reads out easily. */
export const FRIEND_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const FRIEND_CODE_LENGTH = 5;

/** A whole friend code: 5 characters from the alphabet. */
export const FRIEND_CODE_PATTERN = new RegExp(`^[${FRIEND_CODE_ALPHABET}]{${FRIEND_CODE_LENGTH}}$`);

const PUBLIC_ID_LENGTH = 16;

/**
 * A code as someone typed it, upper-cased with spaces and dashes dropped, or undefined if it can't be a friend code, so
 * nothing is looked up for it.
 */
export function readTypedCode(typed: string): string | undefined {
  const code = typed.toUpperCase().replace(/[\s-]/g, "");
  return FRIEND_CODE_PATTERN.test(code) ? code : undefined;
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
