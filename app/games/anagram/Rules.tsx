import { SCORING_MILESTONES } from "../../../games/anagram/milestones";
import { GOAL_WORD_COUNT, LETTER_COUNT, MIN_WORD_LENGTH } from "../../../games/anagram/puzzle";
import { PANGRAM_BONUS } from "../../../games/anagram/scoring";

/** Wordsmith's rules in brief: making words, goal words, points and milestones. */
export function WordsmithRules() {
  const milestoneNames = SCORING_MILESTONES.map((milestone) => milestone.name);
  return (
    <>
      <p>
        Make as many words as you can from the {LETTER_COUNT} letters. Words need at least {MIN_WORD_LENGTH} letters,
        and letters can be used more than once.
      </p>
      <h3 className="mt-4 font-semibold">Goal words</h3>
      <p className="mt-1">
        {GOAL_WORD_COUNT} goal words are shown as empty boxes, one per letter. Find them all to finish the day and keep
        your streak. Every word still scores after that.
      </p>
      <h3 className="mt-4 font-semibold">Points</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>A {MIN_WORD_LENGTH}-letter word scores 1 point.</li>
        <li>Longer words score 1 point per letter.</li>
        <li>
          A word that uses all {LETTER_COUNT} letters scores {PANGRAM_BONUS} bonus points.
        </li>
      </ul>
      <h3 className="mt-4 font-semibold">Bonus words</h3>
      <p className="mt-1">
        Less common words are bonus words. They don't score or count toward goal words, milestones or your streak.
      </p>
      <h3 className="mt-4 font-semibold">Milestones</h3>
      <p className="mt-1">
        As your score grows you pass milestones, from {milestoneNames.at(0)} to {milestoneNames.at(-1)}, set by each
        puzzle's total points.
      </p>
    </>
  );
}
