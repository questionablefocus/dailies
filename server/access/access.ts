import type { CalendarDate } from "../shared/calendar-date";
import { decideAccess, type Entitlements, NO_ENTITLEMENTS, type PuzzleAccess } from "./access-policy";

/** Looks up what a player has been granted. Nobody has entitlements until the Entitlements context exists. */
export type EntitlementsLookup = (playerId: string) => Promise<Entitlements>;

const nobodyHasEntitlements: EntitlementsLookup = async () => NO_ENTITLEMENTS;

/** Access application service: which puzzles a player may open. */
export function createAccess(entitlementsOf: EntitlementsLookup = nobodyHasEntitlements) {
  return {
    async toPuzzle(playerId: string, puzzleDate: CalendarDate, playerToday: CalendarDate): Promise<PuzzleAccess> {
      return decideAccess(puzzleDate, playerToday, await entitlementsOf(playerId));
    },
  };
}

export type Access = ReturnType<typeof createAccess>;
