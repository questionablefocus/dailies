import { data } from "react-router";

import { nameToShowBack, suggestedDisplayName } from "../../server/social/display-name";
import {
  type ChangeAnswer,
  type FriendsListChange,
  NOT_IN_YOUR_LIST,
  type StartResult,
} from "../../server/social/social";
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

/**
 * A page asking for the name friends see: with the name kept, and why the last try didn't start Friends, if it
 * didn't.
 */
export type NameStepPage = { view: "name-step"; name: string; problem?: string; answer?: ChangeAnswer };

/** The name step again after a start that didn't start Friends (400): the name refused, or starting again too soon. */
export function nameStepAfter(started: Exclude<StartResult, { kind: "started" }>, typedName: string) {
  const name = nameToShowBack(typedName);
  switch (started.kind) {
    case "refused-name":
      return data<NameStepPage>({ view: "name-step", name, problem: started.problem }, 400);
    case "left-too-recently":
      // A page message: the name is fine, it's the start that's too soon.
      return data<NameStepPage>({ view: "name-step", name, answer: started.answer }, 400);
  }
}

/**
 * The name step for a change that needs a name on Friends the account doesn't have (it left in another tab), with the
 * account's suggested name (400).
 */
export function nameStepFirst(accountName: string | null) {
  const page: NameStepPage = {
    view: "name-step",
    name: suggestedDisplayName(accountName),
    problem: "Choose your name first.",
  };
  return data(page, 400);
}
