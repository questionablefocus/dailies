import type { StepRejection } from "../../../games/target/steps";

/** Why a step couldn't be made, for the player. */
export function refusalMessage(reason: StepRejection): string {
  switch (reason) {
    case "unavailable_number":
    case "same_number":
      return "Pick two different numbers";
    case "not_positive":
      return "That would make zero or less: put the larger number first";
    case "not_whole":
      return "That doesn't divide exactly";
  }
}
