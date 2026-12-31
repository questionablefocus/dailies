import { describe, expect, it } from "vitest";

import { containsBlockedStem, formsOf } from "./bonus-word-exclusions";

/** One row for every ending formsOf adds, written by hand, so dropping any single ending fails a row. */
const FORMS_BY_ENDING: [rule: string, word: string, form: string][] = [
  ["-s", "whore", "whores"],
  ["-es", "bitch", "bitches"],
  ["-d", "rape", "raped"],
  ["-ed", "pervert", "perverted"],
  ["-ing", "pervert", "perverting"],
  ["-er", "pervert", "perverter"],
  ["-ers", "pervert", "perverters"],
  ["-est", "daft", "daftest"],
  ["-y", "spunk", "spunky"],
  ["-ly", "lewd", "lewdly"],
  ["-ish", "boor", "boorish"],
  ["-ism", "mongol", "mongolism"],
  ["-isms", "mongol", "mongolisms"],
  ["-ist", "racial", "racialist"],
  ["-ists", "racial", "racialists"],
  ["-ry", "bigot", "bigotry"],
  ["-al", "nymph", "nymphal"],
  ["-ness", "sexless", "sexlessness"],
  ["-nesses", "sexless", "sexlessnesses"],
  ["-ess", "murder", "murderess"],
  ["-esses", "murder", "murderesses"],
  ["dropped e, -ing", "rape", "raping"],
  ["dropped e, -ish", "whore", "whorish"],
  ["dropped e, -y", "grope", "gropy"],
  ["dropped e, -ism", "rape", "rapism"],
  ["dropped e, -ist", "rape", "rapist"],
  ["dropped e, -ists", "rape", "rapists"],
  ["dropped e, -al", "urine", "urinal"],
  ["dropped e, -er", "grope", "groper"],
  ["dropped e, -ers", "grope", "gropers"],
  ["-ry after a final e", "rape", "rapery"],
  ["spelled -ie, -s", "hussy", "hussies"],
  ["spelled -ie, -d", "hussy", "hussied"],
  ["spelled -ie, dropped e, -er", "hussy", "hussier"],
  ["y to i, -iest", "hussy", "hussiest"],
  ["y to i, -ily", "hussy", "hussily"],
  ["y to i, -iness", "hussy", "hussiness"],
  ["y to i, -ish", "hussy", "hussish"],
  ["y to i, -ified", "sissy", "sissified"],
  ["y to i, -ify", "sissy", "sissify"],
  ["y to i, -ifies", "sissy", "sissifies"],
  ["y to i, -ifying", "sissy", "sissifying"],
  ["-um to -a", "scrotum", "scrota"],
  ["-um to -al", "scrotum", "scrotal"],
  ["-us to -i", "succubus", "succubi"],
  ["-is to -es", "metastasis", "metastases"],
  ["-a to -ae", "areola", "areolae"],
  ["-a to -ar", "areola", "areolar"],
  ["-a to -ate", "areola", "areolate"],
  ["doubled consonant, -ed", "gyp", "gypped"],
  ["doubled consonant, -ing", "gyp", "gypping"],
  ["doubled consonant, -er", "gyp", "gypper"],
  ["doubled consonant, -ers", "gyp", "gyppers"],
  ["doubled consonant, -y", "crap", "crappy"],
  ["doubled consonant, -ies", "crap", "crappies"],
  ["doubled consonant, -ier", "crap", "crappier"],
  ["doubled consonant, -iest", "crap", "crappiest"],
  ["spelled -ie", "chippy", "chippie"],
  ["spelled -ey", "chippy", "chippey"],
  ["spelled -y", "druggie", "druggy"],
  ["another spelling's form", "druggie", "druggies"],
];

describe("the forms of a word kept out of the bonus words", () => {
  it.each(FORMS_BY_ENDING)("include %s: %s gives %s", (_, word, form) => {
    expect(formsOf(word)).toContain(form);
  });

  it("include the word itself", () => {
    expect(formsOf("whore")).toContain("whore");
  });
});

describe("strong profanity inside a longer word", () => {
  it("is found anywhere in the word", () => {
    expect(["horseshit", "cocksuckers", "motherfucker"].every(containsBlockedStem)).toBe(true);
    expect(["shiitake", "cocksure", "spitter"].some(containsBlockedStem)).toBe(false);
  });
});
