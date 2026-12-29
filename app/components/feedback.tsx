import { useEffect, useEffectEvent, useRef, useState } from "react";

import { createFeedbackCounter } from "./feedback-count";

/**
 * A message flashed after a move, such as "Not in word list". `count` grows every time one is shown, even after a
 * clear, so the same message shown again is a new one.
 */
export interface Feedback<Kind extends string> {
  message: string;
  kind?: Kind;
  count: number;
}

/**
 * The latest feedback message for a game, shown afresh (and announced again) even when it repeats. With `clearAfterMs`
 * it goes away by itself.
 */
export function useFeedback<Kind extends string = never>({ clearAfterMs }: { clearAfterMs?: number } = {}) {
  const [feedback, setFeedback] = useState<Feedback<Kind>>();
  const counter = useRef(createFeedbackCounter());
  const clearOnTimeout = useEffectEvent(() => setFeedback(undefined));

  useEffect(() => {
    if (feedback === undefined || clearAfterMs === undefined) return;
    const timer = setTimeout(clearOnTimeout, clearAfterMs);
    return () => clearTimeout(timer);
  }, [feedback, clearAfterMs]);

  return {
    feedback,
    show(message: string, kind?: Kind) {
      setFeedback({ message, kind, count: counter.current.next() });
    },
    clear() {
      setFeedback(undefined);
    },
  };
}

/** A live region showing the latest feedback, restarting its entrance each time a message is shown. */
export function FeedbackMessage<Kind extends string>({
  feedback,
  label,
  className,
  messageClassName,
}: {
  feedback: Feedback<Kind> | undefined;
  label?: string;
  className: string;
  messageClassName?: (kind: Kind | undefined) => string;
}) {
  return (
    <output aria-label={label} aria-live="polite" className={className}>
      {feedback && (
        <p key={feedback.count} className={messageClassName?.(feedback.kind)}>
          {feedback.message}
        </p>
      )}
    </output>
  );
}
