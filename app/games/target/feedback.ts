import type { SubmitTryRefusal } from "../../../games/target/progress";

/** Why a step couldn't be made, or a try couldn't be banked, for the player. */
export function refusalMessage({ reason }: Pick<SubmitTryRefusal, "reason">): string {
  switch (reason) {
    case "unavailable_number":
    case "same_number":
      return "Pick two different numbers";
    case "not_positive":
      return "That would make zero or less: put the larger number first";
    case "not_whole":
      return "That doesn't divide exactly";
    case "not_closer":
      return "That's no closer than your closest try";
    case "too_many_tries":
      return "No more tries to bank: make the target or reveal a solution";
    case "no_steps":
      return "Combine some numbers first";
    case "past_target":
    case "finished":
      return "You've made the target";
  }
}
