import { useState } from "react";

import { ControlButton } from "~/components/ControlButton";
import { FeedbackMessage, useFeedback } from "~/components/feedback";
import { usePhysicalKeyboard } from "~/components/physical-keyboard";
import { ShareButton } from "~/components/ShareButton";

import { goalWordsOf } from "../../../games/anagram/goal-words";
import { shuffleLetters } from "../../../games/anagram/letters";
import { isDone, outcomeOf } from "../../../games/anagram/outcome";
import { submitWord, type AnagramProgress } from "../../../games/anagram/progress";
import type { AnagramPuzzle } from "../../../games/anagram/puzzle";
import { shareText } from "../../../games/anagram/share";
import { feedbackFor, type SubmissionFeedback } from "./feedback";
import { FoundWordsList } from "./FoundWordsList";
import { GoalWords } from "./GoalWords";
import { LetterTiles } from "./LetterTiles";
import { MilestoneTrack } from "./MilestoneTrack";
import { ResultPanel } from "./ResultPanel";
import { wordsmithUi } from "./ui";

const MAX_WORD_LENGTH = 20;

export interface WordsmithGameProps {
  puzzle: AnagramPuzzle;
  puzzleNumber: number;
  /** The puzzle's permalink, which ends the share text. */
  puzzleUrl: string;
  /** The player's found words, owned by the page (which saves them). */
  progress: AnagramProgress;
  /** Called with the new progress whenever the player finds a word. */
  onProgress: (progress: AnagramProgress) => void;
}

export function WordsmithGame({ puzzle, puzzleNumber, puzzleUrl, progress, onProgress }: WordsmithGameProps) {
  const [letterOrder, setLetterOrder] = useState(puzzle.letters);
  const [word, setWord] = useState("");
  const { feedback, show } = useFeedback<SubmissionFeedback["kind"]>();
  const outcome = outcomeOf(puzzle, progress);
  const goalWords = goalWordsOf(puzzle);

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
        <p className="text-center text-sm text-stone-600">
          Make words of 4 or more letters. Letters can be used more than once.
        </p>
        <FeedbackMessage
          feedback={feedback}
          label="Word feedback"
          className="flex h-9 items-center"
          messageClassName={(kind) => `rounded-full px-4 py-1 font-medium ${kind ? FEEDBACK_STYLES[kind] : ""}`}
        />
        <CurrentWord word={word} />
        <LetterTiles letters={letterOrder} onLetter={addLetter} />
        <div className="flex gap-3">
          <ControlButton theme={wordsmithUi.theme} onClick={deleteLetter}>
            Delete
          </ControlButton>
          <ControlButton theme={wordsmithUi.theme} onClick={shuffle}>
            Shuffle
          </ControlButton>
          <ControlButton theme={wordsmithUi.theme} onClick={enterWord} primary>
            Enter
          </ControlButton>
        </div>
      </div>

      {isDone(outcome) && outcome.milestone !== "every-word" && <ResultPanel outcome={outcome} />}
      <GoalWords goalWords={goalWords} foundWords={progress.foundWords} goalWordsFound={outcome.goalWordsFound} />
      <FoundWordsList words={progress.foundWords} />
      <ShareButton text={shareText(puzzleNumber, outcome, puzzleUrl)} url={puzzleUrl} />
    </div>
  );
}

function CurrentWord({ word }: { word: string }) {
  return (
    <output
      aria-label="Current word"
      className="flex h-12 min-w-48 items-center justify-center border-b-2 border-stone-300 px-2 text-3xl font-bold tracking-widest uppercase"
    >
      {word}
    </output>
  );
}

const FEEDBACK_STYLES: Record<SubmissionFeedback["kind"], string> = {
  accepted: "bg-teal-100 text-teal-900",
  goal: "bg-teal-200 text-teal-950 font-semibold",
  done: "bg-teal-700 text-white text-lg font-bold",
  pangram: "bg-amber-300 text-amber-950 text-lg font-bold animate-bounce",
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
