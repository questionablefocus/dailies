import { data } from "react-router";

import { type ChangeAnswer, type FriendsListChange, NOT_IN_YOUR_LIST } from "../../server/social/social";
import { refuseUnknownFriendsChange } from "./friends-guard.server";

/**
 * The handler for the change a Friends form asked for, by its `intent`, from the page's map of changes: a change the
 * map doesn't have is refused, so the map's keys are the page's only changes.
 */
export function changeAsked<T>(changes: Record<string, () => T>, intent: FormDataEntryValue | null): () => T {
  if (typeof intent !== "string" || !Object.hasOwn(changes, intent)) refuseUnknownFriendsChange();
  return changes[intent]!;
}

/**
 * A list page's answer to a change on it, with the list read again: the list and the answer (400 when it's a problem),
 * the list and a 404 for anyone not in it, or the page asking for a name first.
 */
export async function answerListChange<List extends object>(change: FriendsListChange, readList: () => Promise<List>) {
  type Page = { view: "not-started" } | (List & { answer: ChangeAnswer });
  if (change.kind === "not-started") return data<Page>({ view: "not-started" }, 400);
  const list = await readList();
  if (change.kind === "not-in-your-list") return data<Page>({ ...list, answer: NOT_IN_YOUR_LIST }, 404);
  return data<Page>({ ...list, answer: change.answer }, change.answer.isProblem ? 400 : 200);
}
