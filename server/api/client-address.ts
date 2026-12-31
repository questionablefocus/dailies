/**
 * What a client's address is counted under: an IPv4 address as it is, an IPv6 address by its /64, the block a single
 * home or phone is usually given, so a client can't step through the addresses of its own block. Every request has
 * `CF-Connecting-IP` in production; requests without one (local tools) share one count.
 */
export function clientAddressKey(request: Request): string {
  const address = request.headers.get("CF-Connecting-IP");
  if (!address) return "unknown";
  return address.includes(":") ? (ipv6NetworkKey(address) ?? address) : address;
}

const IPV4_MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const IPV6_GROUP = /^[0-9a-f]{1,4}$/i;
const IPV4_OCTET = /^(?:0|[1-9]\d{0,2})$/;

/**
 * An IPv6 address's /64 network, such as `2001:db8:1:2::/64` (an IPv4 address written as IPv6, `::ffff:1.2.3.4`, is
 * counted as that IPv4 address), or undefined if it isn't a well-formed address.
 */
export function ipv6NetworkKey(address: string): string | undefined {
  const mapped = IPV4_MAPPED.exec(address);
  if (mapped) return isValidIpv4(mapped[1]!) ? mapped[1] : undefined;

  const halves = address.split("::");
  if (halves.length > 2) return undefined;
  const head = parseGroups(halves[0], halves.length === 1);
  const tail = halves.length === 2 ? parseGroups(halves[1], true) : [];
  if (head === undefined || tail === undefined) return undefined;
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return undefined;
  const groups = [...head, ...Array.from({ length: halves.length === 2 ? missing : 0 }, () => "0"), ...tail];
  const network = groups.slice(0, 4);
  return `${network.map((group) => Number.parseInt(group, 16).toString(16)).join(":")}::/64`;
}

/**
 * Parses colon-separated IPv6 groups, validating every group and permitting an embedded IPv4 address only in the
 * final position when `allowTrailingIpv4` is true.
 */
function parseGroups(part: string | undefined, allowTrailingIpv4: boolean): string[] | undefined {
  if (!part) return [];
  const tokens = part.split(":");
  const groups: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.includes(".")) {
      if (!allowTrailingIpv4 || index !== tokens.length - 1 || !isValidIpv4(token)) return undefined;
      const [a, b, c, d] = token.split(".").map(Number) as [number, number, number, number];
      groups.push(((a << 8) | b).toString(16), ((c << 8) | d).toString(16));
    } else {
      if (!IPV6_GROUP.test(token)) return undefined;
      groups.push(token);
    }
  }
  return groups;
}

function isValidIpv4(address: string): boolean {
  const octets = address.split(".");
  return octets.length === 4 && octets.every((octet) => IPV4_OCTET.test(octet) && Number(octet) <= 255);
}
