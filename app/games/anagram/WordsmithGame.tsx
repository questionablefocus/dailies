import { useState } from "react";

import { ShareButton } from "~/components/ShareButton";

import { shuffleLetters } from "../../../games/anagram/letters";
import { outcomeOf } from "../../../games/anagram/outcome";
import { submitWord, type AnagramProgress } from "../../../games/anagram/progress";
import type { AnagramPuzzle } from "../../../games/anagram/puzzle";
import { shareText } from "../../../games/anagram/share";
import { feedbackFor, type SubmissionFeedback } from "./feedback";
import { FoundWordsList } from "./FoundWordsList";
import { LetterTiles } from "./LetterTiles";
import { MilestoneTrack } from "./MilestoneTrack";
import { usePhysicalKeyboard } from "./usePhysicalKeyboard";

const MAX_WORD_LENGTH = 20;

export interface WordsmithGameProps {
  puzzle: AnagramPuzzle;
  puzzleNumber: number;
  /** The player's found words, owned by the page (which saves them). */
  progress: AnagramProgress;
  /** Called with the new progress whenever the player finds a word. */
  onProgress: (progress: AnagramProgress) => void;
}

export function WordsmithGame({ puzzle, puzzleNumber, progress, onProgress }: WordsmithGameProps) {
  const [letterOrder, setLetterOrder] = useState(puzzle.letters);
  const [word, setWord] = useState("");
  const [feedback, setFeedback] = useState<SubmissionFeedback>();
  const [submissionCount, setSubmissionCount] = useState(0);
  const outcome = outcomeOf(puzzle, progress);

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
    setFeedback(feedbackFor(submission.check));
    setSubmissionCount((count) => count + 1);
    setWord("");
    if (submission.check.accepted) onProgress(submission.progress);
  }

  usePhysicalKeyboard({ onLetter: addLetter, onDelete: deleteLetter, onEnter: enterWord });

  return (
    <div className="space-y-6">
      <MilestoneTrack maxScore={puzzle.maxScore} score={outcome.score} />
      {outcome.milestone === "every-word" && <EveryWordCelebration wordCount={outcome.words} />}

      <div className="flex flex-col items-center gap-4">
        <p className="text-center text-sm text-stone-600">
          Make words of 4 or more letters. Letters can be used more than once.
        </p>
        <FeedbackMessage key={submissionCount} feedback={feedback} />
        <CurrentWord word={word} />
        <LetterTiles letters={letterOrder} onLetter={addLetter} />
        <div className="flex gap-3">
          <ControlButton onClick={deleteLetter}>Delete</ControlButton>
          <ControlButton onClick={shuffle}>Shuffle</ControlButton>
          <ControlButton onClick={enterWord} primary>
            Enter
          </ControlButton>
        </div>
      </div>

      <FoundWordsList words={progress.foundWords} />
      <ShareButton text={shareText(puzzleNumber, outcome)} />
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
  pangram: "bg-amber-300 text-amber-950 text-lg font-bold animate-bounce",
  rejected: "bg-stone-200 text-stone-800",
};

function FeedbackMessage({ feedback }: { feedback: SubmissionFeedback | undefined }) {
  return (
    <output aria-label="Word feedback" aria-live="polite" className="flex h-9 items-center">
      {feedback && (
        <p className={`rounded-full px-4 py-1 font-medium ${FEEDBACK_STYLES[feedback.kind]}`}>{feedback.message}</p>
      )}
    </output>
  );
}

function EveryWordCelebration({ wordCount }: { wordCount: number }) {
  return (
    <div className="rounded-lg bg-amber-100 p-4 text-center text-amber-950">
      <p className="text-xl font-bold">Every word!</p>
      <p>You found all {wordCount} words. Come back tomorrow for a new puzzle.</p>
    </div>
  );
}

function ControlButton({
  onClick,
  primary = false,
  children,
}: {
  onClick: () => void;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      // Keep focus off the controls so a physical Enter submits the word instead of pressing the last one tapped.
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`rounded-full border-2 px-5 py-2 font-medium ${
        primary ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 bg-white text-stone-800"
      }`}
    >
      {children}
    </button>
  );
}
