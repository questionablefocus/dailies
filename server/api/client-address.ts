/**
 * What a client's address is counted under: an IPv4 address as it is, an IPv6 address by its /64, the block a single
 * home or phone is usually given, so a client can't step through the addresses of its own block. Every request has
 * `CF-Connecting-IP` in production; requests without one (local tools) share one count.
 */
export function clientAddressKey(request: Request): string {
  const address = request.headers.get("CF-Connecting-IP");
  if (address === null) return "unknown";
  return address.includes(":") ? (ipv6NetworkKey(address) ?? address) : address;
}

const IPV4_MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const IPV6_GROUP = /^[0-9a-f]{1,4}$/i;

/**
 * An IPv6 address's /64 network, such as `2001:db8:1:2::/64` (an IPv4 address written as IPv6, `::ffff:1.2.3.4`, is
 * counted as that IPv4 address), or undefined if it isn't a well-formed address.
 */
export function ipv6NetworkKey(address: string): string | undefined {
  const mapped = IPV4_MAPPED.exec(address);
  if (mapped) return mapped[1];

  const halves = address.split("::");
  if (halves.length > 2) return undefined;
  const head = groupsIn(halves[0]);
  const tail = groupsIn(halves[1]);
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return undefined;
  const groups = [...head, ...Array.from({ length: halves.length === 2 ? missing : 0 }, () => "0"), ...tail];
  const network = groups.slice(0, 4);
  if (!network.every((group) => IPV6_GROUP.test(group))) return undefined;
  return `${network.map((group) => Number.parseInt(group, 16).toString(16)).join(":")}::/64`;
}

/** The groups written in part of an IPv6 address. An IPv4 address written at the end takes the place of two groups. */
function groupsIn(part: string | undefined): string[] {
  return part ? part.split(":").flatMap((group) => (group.includes(".") ? ["0", "0"] : [group])) : [];
}
