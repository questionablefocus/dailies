import { pluralise } from "../counts";

export type MilestoneId =
  | "warming-up"
  | "getting-going"
  | "on-a-roll"
  | "wordy"
  | "wordsmith"
  | "lexicon"
  | "every-word";

export interface Milestone {
  id: MilestoneId;
  name: string;
  /** Share of the puzzle's max score needed, as a whole percentage. */
  percentOfMaxScore: number;
}

export const MILESTONES: readonly Milestone[] = [
  { id: "warming-up", name: "Warming up", percentOfMaxScore: 0 },
  { id: "getting-going", name: "Getting going", percentOfMaxScore: 5 },
  { id: "on-a-roll", name: "On a roll", percentOfMaxScore: 15 },
  { id: "wordy", name: "Wordy", percentOfMaxScore: 30 },
  { id: "wordsmith", name: "Wordsmith", percentOfMaxScore: 50 },
  { id: "lexicon", name: "Lexicon", percentOfMaxScore: 75 },
  { id: "every-word", name: "Every word", percentOfMaxScore: 100 },
];

/** The milestones that take points to reach: every one after "Warming up", which every play starts at. */
export const SCORING_MILESTONES: readonly Milestone[] = MILESTONES.filter(
  ({ percentOfMaxScore }) => percentOfMaxScore > 0,
);

export interface MilestoneThreshold extends Milestone {
  /** Points needed to reach this milestone on a particular puzzle. */
  points: number;
}

export interface MilestoneProgress {
  current: MilestoneThreshold;
  /** Undefined once every word has been found. */
  next: MilestoneThreshold | undefined;
  pointsToNext: number;
}

/** Points needed for each milestone, rounded up so a milestone is never reached below its share. */
export function milestoneThresholds(maxScore: number): MilestoneThreshold[] {
  return MILESTONES.map((milestone) => ({
    ...milestone,
    points: Math.ceil((milestone.percentOfMaxScore * maxScore) / 100),
  }));
}

export function milestoneProgress(maxScore: number, score: number): MilestoneProgress {
  const thresholds = milestoneThresholds(maxScore);
  const reached = thresholds.filter((threshold) => score >= threshold.points);
  const current = reached.at(-1) ?? thresholds[0]!;
  const next = thresholds.find((threshold) => score < threshold.points);
  return { current, next, pointsToNext: next ? next.points - score : 0 };
}

const MILESTONE_BY_ID: Record<MilestoneId, Milestone> = {
  "warming-up": MILESTONES[0]!,
  "getting-going": MILESTONES[1]!,
  "on-a-roll": MILESTONES[2]!,
  wordy: MILESTONES[3]!,
  wordsmith: MILESTONES[4]!,
  lexicon: MILESTONES[5]!,
  "every-word": MILESTONES[6]!,
};

const MILESTONE_RANK: Record<MilestoneId, number> = {
  "warming-up": 0,
  "getting-going": 1,
  "on-a-roll": 2,
  wordy: 3,
  wordsmith: 4,
  lexicon: 5,
  "every-word": 6,
};

export function findMilestone(id: MilestoneId): Milestone {
  return MILESTONE_BY_ID[id];
}

/** A play's milestone and words, as both the share text and the summary put them: "Wordy · 23 words". */
export function milestoneAndWords({ milestone, words }: { milestone: MilestoneId; words: number }): string {
  return `${findMilestone(milestone).name} · ${pluralise(words, "word")}`;
}

export function hasReachedMilestone(reached: MilestoneId, target: MilestoneId): boolean {
  return MILESTONE_RANK[reached] >= MILESTONE_RANK[target];
}
