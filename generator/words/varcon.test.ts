import { describe, expect, it } from "vitest";

import { parseVarcon } from "./varcon";

/** Real lines from VarCon 2020.12.07's `varcon.txt`. */
const VARCON_LINES = [
  "A Cv DV: color / B C D: colour",
  "A Cv DV: color's / B C D: colour's",
  "A: fiber / B: fibre",
  "A B: meter | measuring device",
  "A Cv: meter / B C: metre | <N> metric meter, rhythmic pattern",
  "A Bv C: blond / Av B Cv: blonde | form generally used",
  "A: mat / A. Bv C: matte / AV B: matt | make matte # Ox Amer thinks its matte, M-W: mat",
  "A Z: organize / B: organise",
  "A CV: check / B C: cheque | bank",
  "A B: check | verify",
  "# abettor <verified> (level 50)",
].join("\n");

describe("reading VarCon", () => {
  const varcon = parseVarcon(VARCON_LINES);

  it("pairs each preferred American spelling with its preferred British spelling, once, without possessives", () => {
    expect(varcon.pairs).toEqual([
      { american: "color", british: "colour" },
      { american: "fiber", british: "fibre" },
      { american: "meter", british: "metre" },
      { american: "blond", british: "blonde" },
      { american: "mat", british: "matt" },
      { american: "organize", british: "organise" },
      { american: "check", british: "cheque" },
    ]);
  });

  it("knows the spellings British English uses in some sense: preferred, equal, a variant or the '-ize' spelling", () => {
    expect([...varcon.usedInBritain].toSorted()).toEqual([
      "blond",
      "blonde",
      "check",
      "cheque",
      "colour",
      "fibre",
      "matt",
      "matte",
      "meter",
      "metre",
      "organise",
      "organize",
    ]);
  });

  it("finds the spellings only American English uses, whatever the notes say", () => {
    expect([...varcon.americanOnly].toSorted()).toEqual(["color", "fiber", "mat"]);
  });
});
