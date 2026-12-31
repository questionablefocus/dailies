import type { ShouldRevalidateFunctionArgs } from "react-router";

/**
 * Every Friends page with a loader exports this as its `shouldRevalidate`: after one of its own changes, the page
 * doesn't reload its data. Instead each of its actions answers with the whole page, in its loader's shape, and the
 * page renders `actionData ?? loaderData`, so whichever answered last is shown whole. A change that went through then
 * never leads to a read the Friends reads limit could refuse, so "Too many requests" can't hide it. (Without
 * JavaScript, the action and the page's loaders answer one request, counted once, as a change.)
 */
export function noReloadAfterAChange({ formMethod, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  if (formMethod !== undefined && formMethod.toUpperCase() !== "GET") return false;
  return defaultShouldRevalidate;
}
