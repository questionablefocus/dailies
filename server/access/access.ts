import { addDays, type CalendarDate, type DateRange } from "../shared/calendar-date";
import { decideAccess, type Entitlements, FREE_WINDOW_DAYS, type PuzzleAccess } from "./access-policy";

/** Looks up what a player has been granted. The Entitlements context (payments) will provide one. */
export type EntitlementsLookup = (playerId: string) => Promise<Entitlements>;

/** Every player has the archive: what production runs until the paywall (PLAN.md §1.8). */
export const everyoneHasTheArchive: EntitlementsLookup = async () => ({ archive: true });

/** No player has the archive: the paywall's world for players who haven't paid. */
export const nobodyHasTheArchive: EntitlementsLookup = async () => ({ archive: false });

/** Access application service: which puzzles a player may open, given what `entitlementsOf` says they've been granted. */
export function createAccess(entitlementsOf: EntitlementsLookup) {
  return {
    async toPuzzle(playerId: string, puzzleDate: CalendarDate, playerToday: CalendarDate): Promise<PuzzleAccess> {
      return decideAccess(puzzleDate, playerToday, await entitlementsOf(playerId));
    },

    /** The puzzle dates open to everyone on `today`: the last 7 days, today included. */
    freeWindow(today: CalendarDate): DateRange {
      return { from: addDays(today, -(FREE_WINDOW_DAYS - 1)), to: today };
    },
  };
}

export type Access = ReturnType<typeof createAccess>;
