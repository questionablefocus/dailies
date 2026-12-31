import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/** False while server-rendered or hydrating, true once the page is interactive. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}
