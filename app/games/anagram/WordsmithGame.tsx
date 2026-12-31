import { useMemo, useState } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage, useFeedback } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";
import { useIsHydrated } from "~/hooks/useIsHydrated";

import { wordsmithRules } from "../../../games/anagram";
import { goalWordsOf } from "../../../games/anagram/goal-words";
import { shuffleLetters } from "../../../games/anagram/letters";
import { isDone, outcomeOf } from "../../../games/anagram/outcome";
import { submitWord } from "../../../games/anagram/progress";
import { shareText } from "../../../games/anagram/share";
import { summarizeOutcome } from "../../../games/anagram/summary";
import type { GameBundle, GameProps } from "../game-ui";
import { feedbackFor, type SubmissionFeedback } from "./feedback";
import { BonusWordsList, FoundWordsList } from "./FoundWordsList";
import { GoalWords } from "./GoalWords";
import { LetterTiles } from "./LetterTiles";
import { MilestoneTrack } from "./MilestoneTrack";
import { WordsmithPuzzleStats } from "./PuzzleStats";
import { ResultPanel } from "./ResultPanel";
import { WordsmithRules } from "./Rules";
import { wordsmithUi } from "./ui";

const MAX_WORD_LENGTH = 20;

export function WordsmithGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: GameProps<"anagram">) {
  const [letterOrder, setLetterOrder] = useState(puzzle.letters);
  const [word, setWord] = useState("");
  const { feedback, show } = useFeedback<SubmissionFeedback["kind"]>();
  const isHydrated = useIsHydrated();
  const outcome = useMemo(() => outcomeOf(puzzle, progress), [puzzle, progress]);
  const goalWords = useMemo(() => goalWordsOf(puzzle), [puzzle]);

  function addLetter(letter: string) {
    setWord((current) => (current.length < MAX_WORD_LENGTH ? current + letter : current));
  }

  function deleteLetter() {
    setWord((current) => current.slice(0, -1));
  }

  function shuffle() {
    setLetterOrder((current) => shuffleLetters(current, Math.random));
  }

  function enterWord() {
    if (word === "") return;
    const submission = submitWord(puzzle, progress, word);
    const { check } = submission;
    const isGoalWord = check.accepted && goalWords.includes(check.word);
    const { message, kind } = feedbackFor(check, isGoalWord, outcomeOf(puzzle, submission.progress));
    show(message, kind);
    setWord("");
    if (submission.check.accepted) onProgress(submission.progress);
  }

  usePhysicalKeyboard({ onLetter: addLetter, onBackspace: deleteLetter, onDelete: deleteLetter, onEnter: enterWord });

  return (
    <div className="space-y-6">
      <MilestoneTrack maxScore={puzzle.maxScore} score={outcome.score} />
      {outcome.milestone === "every-word" && <EveryWordCelebration wordCount={outcome.words} />}

      <div className="flex flex-col items-center gap-4">
        <FeedbackMessage
          feedback={feedback}
          label="Word feedback"
          className="flex h-9 items-center"
          messageClassName={(kind) => `rounded-full px-4 py-1 font-medium ${kind ? FEEDBACK_STYLES[kind] : ""}`}
        />
        <CurrentWord word={word} />
        <LetterTiles letters={letterOrder} onLetter={addLetter} disabled={!isHydrated} />
        <div className="flex gap-3">
          <ControlButton theme={wordsmithUi.theme} onClick={deleteLetter} disabled={!isHydrated}>
            Delete
          </ControlButton>
          <ControlButton theme={wordsmithUi.theme} onClick={shuffle} disabled={!isHydrated}>
            Shuffle
          </ControlButton>
          <ControlButton theme={wordsmithUi.theme} onClick={enterWord} disabled={!isHydrated} primary>
            Enter
          </ControlButton>
        </div>
      </div>

      {isDone(outcome) && outcome.milestone !== "every-word" && <ResultPanel outcome={outcome} />}
      <GoalWords goalWords={goalWords} foundWords={progress.foundWords} goalWordsFound={outcome.goalWordsFound} />
      <FoundWordsList words={progress.foundWords} />
      <BonusWordsList words={progress.bonusWords} />
      <ShareButton result={shareText(puzzleNumber, outcome)} url={puzzleUrl} />
    </div>
  );
}

function CurrentWord({ word }: { word: string }) {
  return (
    <p
      aria-label="Current word"
      className="flex h-12 min-w-48 items-center justify-center border-b-2 border-stone-300 px-2 text-3xl font-bold tracking-widest uppercase"
    >
      {word}
    </p>
  );
}

const FEEDBACK_STYLES: Record<SubmissionFeedback["kind"], string> = {
  accepted: "bg-teal-100 text-teal-900",
  goal: "bg-teal-200 text-teal-950 font-semibold",
  done: "bg-teal-700 text-white text-lg font-bold",
  pangram: "bg-amber-300 text-amber-950 text-lg font-bold motion-safe:animate-pangram-pop",
  bonus: "bg-sky-100 text-sky-900",
  rejected: "bg-stone-200 text-stone-800",
};

function EveryWordCelebration({ wordCount }: { wordCount: number }) {
  return (
    <div className="rounded-lg bg-amber-100 p-4 text-center text-amber-950">
      <p className="text-xl font-bold">Every word!</p>
      <p>You found all {wordCount} words. Come back tomorrow for a new puzzle.</p>
    </div>
  );
}

export const wordsmithBundle: GameBundle<"anagram"> = {
  Game: WordsmithGame,
  rules: wordsmithRules,
  Rules: WordsmithRules,
  PuzzleStatsDetail: WordsmithPuzzleStats,
  summarizeOutcome,
};
