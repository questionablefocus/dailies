import type { ChangeAnswer } from "../../server/social/social";

/**
 * What a Friends change answered: announced as an alert, in red, when it's a problem to fix, and politely otherwise.
 * `focusable` lets a page move focus to it (and not by Tab), for when the page changed around it.
 */
export function FriendsAnswer({
  answer,
  id,
  focusable = false,
  className = "",
}: {
  answer: ChangeAnswer;
  id?: string;
  focusable?: boolean;
  className?: string;
}) {
  const tabIndex = focusable ? -1 : undefined;
  const classes = focusable ? `outline-none ${className}` : className;
  return answer.isProblem ? (
    <p id={id} role="alert" tabIndex={tabIndex} className={`text-sm text-red-700 ${classes}`}>
      {answer.message}
    </p>
  ) : (
    <output id={id} tabIndex={tabIndex} className={`block text-sm text-stone-700 ${classes}`}>
      {answer.message}
    </output>
  );
}
