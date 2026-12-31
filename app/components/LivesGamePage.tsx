import { type ReactNode, type Ref, type RefObject, useRef } from "react";

import { isMistakeFree, livesLeft, type LivesOutcome, type LivesPhase } from "../../games/lives";
import type { GameTheme } from "../games/game-ui";
import { ControlButton } from "./ControlButton";
import { type Feedback, FeedbackMessage } from "./feedback";
import { useFocusOnPhaseChange } from "./focus-on-phase-change";
import { Lives } from "./Lives";
import { LIVES_FEEDBACK_STYLES, type LivesFeedbackKind } from "./lives-feedback";
import { MoveLimitNotice } from "./move-log";
import { pluralise } from "./numbers";
import { ShareButton } from "./ShareButton";

/** How a game with lives looks: its theme, the colour of its hearts, and its result panel's colours. */
export interface LivesGameLook {
  theme: GameTheme;
  /** Fill and text classes for a heart that's still a life. */
  heartClassName: string;
  /** Background and text classes for the result panel. */
  resultClassName: string;
}

/**
 * The page around a game with lives (Sum Strike and Number Cross), a size container (so a board can size itself to the
 * column with `cqw`): lives and the feedback line while playing, or the
 * result once solved; then the game's board, its controls while playing, Restart once out of lives, the move-limit
 * notice at the cap, and Share once there's a result. Focus moves with the phase: to the result heading on a solve,
 * to Restart when lives run out, back to the board after a restart, and to the move-limit notice at the cap.
 */
export function LivesGamePage({
  look,
  phase,
  outcome,
  feedback,
  share,
  puzzleUrl,
  onRestart,
  boardFocus,
  above,
  board,
  controls,
}: {
  look: LivesGameLook;
  phase: LivesPhase;
  outcome: LivesOutcome;
  feedback: Feedback<LivesFeedbackKind> | undefined;
  /** The share text, once there is one. */
  share: string | undefined;
  /** The puzzle's permalink, shared with the result. */
  puzzleUrl: string;
  onRestart: () => void;
  /** What takes focus when play starts again after a restart: the board. */
  boardFocus: RefObject<{ focus(): void } | null>;
  /** Anything shown above the lives or result, such as the puzzle's size. */
  above?: ReactNode;
  board: ReactNode;
  /** The game's controls, shown only while playing. */
  controls: ReactNode;
}) {
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const restart = useRef<HTMLButtonElement>(null);
  const moveLimit = useRef<HTMLParagraphElement>(null);
  useFocusOnPhaseChange(phase, {
    solved: resultHeading,
    "out-of-lives": restart,
    playing: boardFocus,
    "out-of-moves": moveLimit,
  });

  return (
    <div className="@container flex w-full flex-col items-center gap-4">
      {above}
      {phase === "solved" ? (
        <LivesResultPanel outcome={outcome} look={look} headingRef={resultHeading} />
      ) : (
        <>
          <Lives left={livesLeft(outcome.mistakes)} heartClassName={look.heartClassName} />
          <FeedbackMessage
            feedback={feedback}
            label="Feedback"
            className="flex min-h-14 items-center text-center"
            messageClassName={(kind) => `rounded-2xl px-4 py-1 font-medium ${kind ? LIVES_FEEDBACK_STYLES[kind] : ""}`}
          />
        </>
      )}
      {board}
      {phase === "playing" && controls}
      {phase === "out-of-lives" && (
        <ControlButton ref={restart} theme={look.theme} onClick={onRestart} primary>
          Restart
        </ControlButton>
      )}
      {phase === "out-of-moves" && <MoveLimitNotice ref={moveLimit} />}
      {share && <ShareButton result={share} url={puzzleUrl} />}
    </div>
  );
}

/** A solved puzzle: whether it went without a mistake, the lives left in the solving attempt, and any restarts. */
function LivesResultPanel({
  outcome,
  look,
  headingRef,
}: {
  outcome: LivesOutcome;
  look: LivesGameLook;
  /** The heading, which the page focuses on a solve so it is announced. */
  headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <section aria-label="Result" className={`space-y-2 rounded-lg p-4 text-center ${look.resultClassName}`}>
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        {isMistakeFree(outcome) ? "Solved without a mistake!" : "Solved!"}
      </h2>
      <Lives left={livesLeft(outcome.mistakes)} heartClassName={look.heartClassName} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
