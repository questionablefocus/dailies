import { describe, expect, it } from "vitest";

import { suggestedDisplayName } from "./display-name";

describe("the name the name step suggests", () => {
  it("is the first word of the account's name", () => {
    expect(suggestedDisplayName("Ada Lovelace")).toBe("Ada");
  });

  it("is nothing for an account without a name", () => {
    expect(suggestedDisplayName(null)).toBe("");
  });

  it("is never an email address, even when the account's name is one", () => {
    expect(suggestedDisplayName("ada@example.com")).toBe("");
    expect(suggestedDisplayName("ada@example.com Lovelace")).toBe("");
  });

  it("is nothing when the first word breaks the name rules", () => {
    expect(suggestedDisplayName("ㅤ Bob")).toBe("");
  });

  it("is tidied as a typed name is, so a phone's curly apostrophe becomes '", () => {
    expect(suggestedDisplayName("D’Arcy Smith")).toBe("D'Arcy");
  });
});
