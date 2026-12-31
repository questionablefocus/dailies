import { describe, expect, it } from "vitest";

import { clientAddressKey, ipv6NetworkKey } from "./client-address";

describe("the network an IPv6 address is counted under", () => {
  it.each([
    ["a full address, by its first four groups", "2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["any address in the same /64 alike", "2001:db8:1:2:ffff:ffff:ffff:ffff", "2001:db8:1:2::/64"],
    ["upper case, as lower case", "2001:DB8::", "2001:db8:0:0::/64"],
    ["leading zeros dropped", "2001:0db8:0000:0001::1", "2001:db8:0:1::/64"],
    ["a gap inside the network", "2001:db8::1:2:3:4", "2001:db8:0:0::/64"],
    ["the unspecified address", "::", "0:0:0:0::/64"],
    ["an IPv4 address written as IPv6, as that IPv4 address", "::ffff:1.2.3.4", "1.2.3.4"],
    ["an embedded IPv4 address in the final position", "2001:db8:1:2:3:4:192.0.2.1", "2001:db8:1:2::/64"],
    ["an embedded IPv4 address after ::", "::192.0.2.1", "0:0:0:0::/64"],
  ])("%s", (_, address, network) => {
    expect(ipv6NetworkKey(address)).toBe(network);
  });

  it.each([
    ["two gaps", "2001:db8::1::2"],
    ["too few groups", "2001:db8:1"],
    ["too many groups", "1:2:3:4:5:6:7:8:9"],
    ["a group that isn't hexadecimal", "gggg::1"],
    ["a non-hexadecimal group after the /64 prefix", "2001:db8:1:2::zzzz"],
    ["a group that's too long", "12345::1"],
    ["a dotted token before ::", "foo.bar::1"],
    ["an embedded IPv4 address before ::", "1.2.3.4::1"],
    ["an embedded IPv4 address not in the final position", "2001:db8::192.0.2.1:5"],
    ["an embedded IPv4 address with an octet above 255", "::ffff:256.0.0.1"],
    ["a general embedded IPv4 address with an octet above 255", "2001:db8:1:2:3:4:192.0.2.256"],
    ["an embedded IPv4 address with too few octets", "2001:db8:1:2:3:4:192.0.2"],
    ["a leading single colon", ":1:2:3:4:5:6:7"],
    ["a trailing single colon", "1:2:3:4:5:6:7:"],
  ])("refuses %s", (_, address) => {
    expect(ipv6NetworkKey(address)).toBeUndefined();
  });
});

describe("clientAddressKey", () => {
  it("treats missing and empty CF-Connecting-IP headers as unknown", () => {
    expect(clientAddressKey(new Request("https://dailies.test"))).toBe("unknown");
    expect(clientAddressKey(new Request("https://dailies.test", { headers: { "CF-Connecting-IP": "" } }))).toBe(
      "unknown",
    );
  });
});
