import type { ChangeAnswer } from "../../server/social/social";

/** What a Friends change answered: announced as an alert, in red, when it's a problem to fix, and politely otherwise. */
export function FriendsAnswer({
  answer,
  id,
  className = "",
}: {
  answer: ChangeAnswer;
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
