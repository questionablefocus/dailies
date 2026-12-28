const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TIME_LENGTH = 10;
const RANDOM_LENGTH = 16;
const ULID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** A new ULID: 48-bit millisecond timestamp then 80 random bits, Crockford base32. Sorts by creation time. */
export function newUlid(now: number = Date.now()): string {
  let time = "";
  let remaining = now;
  for (let index = 0; index < TIME_LENGTH; index++) {
    time = CROCKFORD_BASE32.charAt(remaining % 32) + time;
    remaining = Math.floor(remaining / 32);
  }
  // 256 is a multiple of 32, so taking each byte modulo 32 keeps the characters uniform.
  const randomBytes = crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH));
  const random = Array.from(randomBytes, (byte) => CROCKFORD_BASE32.charAt(byte % 32)).join("");
  return time + random;
}

export function isUlid(value: string): boolean {
  return ULID_PATTERN.test(value);
}
