import { useRouteLoaderData } from "react-router";

import type { loader as rootLoader } from "../root";
import type { AccountState } from "./account";

/** What the root loader says about signing in, for any component on any page. */
export function useAccount(): AccountState | undefined {
  return useRouteLoaderData<typeof rootLoader>("root")?.account;
}
