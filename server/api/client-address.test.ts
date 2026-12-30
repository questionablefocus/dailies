import { describe, expect, it } from "vitest";

import { ipv6NetworkKey } from "./client-address";

describe("the network an IPv6 address is counted under", () => {
  it.each([
    ["a full address, by its first four groups", "2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["any address in the same /64 alike", "2001:db8:1:2:ffff:ffff:ffff:ffff", "2001:db8:1:2::/64"],
    ["upper case, as lower case", "2001:DB8::", "2001:db8:0:0::/64"],
    ["leading zeros dropped", "2001:0db8:0000:0001::1", "2001:db8:0:1::/64"],
    ["a gap inside the network", "2001:db8::1:2:3:4", "2001:db8:0:0::/64"],
    ["the unspecified address", "::", "0:0:0:0::/64"],
    ["an IPv4 address written as IPv6, as that IPv4 address", "::ffff:1.2.3.4", "1.2.3.4"],
  ])("%s", (_, address, network) => {
    expect(ipv6NetworkKey(address)).toBe(network);
  });

  it.each([
    ["two gaps", "2001:db8::1::2"],
    ["too few groups", "2001:db8:1"],
    ["too many groups", "1:2:3:4:5:6:7:8:9"],
    ["a group that isn't hexadecimal", "gggg::1"],
    ["a group that's too long", "12345::1"],
  ])("refuses %s", (_, address) => {
    expect(ipv6NetworkKey(address)).toBeUndefined();
  });
});
