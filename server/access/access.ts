import { addDays, type CalendarDate } from "../shared/calendar-date";
import { decideAccess, type Entitlements, FREE_WINDOW_DAYS, NO_ENTITLEMENTS, type PuzzleAccess } from "./access-policy";

/** Looks up what a player has been granted. Nobody has entitlements until the Entitlements context exists. */
export type EntitlementsLookup = (playerId: string) => Promise<Entitlements>;

const nobodyHasEntitlements: EntitlementsLookup = async () => NO_ENTITLEMENTS;

/** Access application service: which puzzles a player may open. */
export function createAccess(entitlementsOf: EntitlementsLookup = nobodyHasEntitlements) {
  return {
    async toPuzzle(playerId: string, puzzleDate: CalendarDate, playerToday: CalendarDate): Promise<PuzzleAccess> {
      return decideAccess(puzzleDate, playerToday, await entitlementsOf(playerId));
    },

    /** The puzzle dates open to everyone on `today`: the last 7 days, today included. */
    freeWindow(today: CalendarDate): { from: CalendarDate; to: CalendarDate } {
      return { from: addDays(today, -(FREE_WINDOW_DAYS - 1)), to: today };
    },
  };
}

export type Access = ReturnType<typeof createAccess>;
