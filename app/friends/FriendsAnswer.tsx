import type { FollowAnswer } from "../../server/social/social";

/** The class every button in a Friends list row shares: a pill 44 px high. */
export const ROW_BUTTON_CLASS =
  "min-h-11 rounded-full border border-stone-300 px-4 text-sm font-medium hover:bg-stone-100 disabled:opacity-60";

/** What a Friends change answered: announced as an alert, in red, when it's a problem to fix, and politely otherwise. */
export function FriendsAnswer({
  answer,
  id,
  className = "",
}: {
  answer: FollowAnswer;
  id?: string;
  className?: string;
}) {
  return answer.isProblem ? (
    <p id={id} role="alert" className={`text-sm text-red-700 ${className}`}>
      {answer.message}
    </p>
  ) : (
    <output id={id} className={`block text-sm text-stone-700 ${className}`}>
      {answer.message}
    </output>
  );
}
