import { describe, expect, it } from "vitest";

import { shareText } from "./share";

describe("Wordsmith share text", () => {
  it("shows the goal words found, milestone and words, with a milestone bar", () => {
    const outcome = {
      words: 23,
      score: 61,
      milestone: "wordy",
      pangramsFound: 1,
      goalWordsFound: 4,
      bonusWordsFound: 0,
    } as const;

    expect(shareText(12, outcome)).toBe("Wordsmith #12 · 4/7 · Wordy · 23 words\n🟨🟨🟨⬜⬜⬜");
  });

  it("marks a play that is done", () => {
    const outcome = {
      words: 23,
      score: 61,
      milestone: "wordy",
      pangramsFound: 1,
      goalWordsFound: 7,
      bonusWordsFound: 0,
    } as const;

    expect(shareText(12, outcome)).toBe("Wordsmith #12 ✅ 7/7 · Wordy · 23 words\n🟨🟨🟨⬜⬜⬜");
  });

  it("uses the singular for a single word", () => {
    const outcome = {
      words: 1,
      score: 1,
      milestone: "warming-up",
      pangramsFound: 0,
      goalWordsFound: 1,
      bonusWordsFound: 0,
    } as const;

    expect(shareText(3, outcome)).toBe("Wordsmith #3 · 1/7 · Warming up · 1 word\n⬜⬜⬜⬜⬜⬜");
  });

  it("adds the bonus words found, once there are any", () => {
    const outcome = {
      words: 23,
      score: 61,
      milestone: "wordy",
      pangramsFound: 1,
      goalWordsFound: 7,
      bonusWordsFound: 3,
    } as const;

    expect(shareText(12, outcome)).toBe("Wordsmith #12 ✅ 7/7 · Wordy · 23 words · +3 bonus words\n🟨🟨🟨⬜⬜⬜");
  });
});
