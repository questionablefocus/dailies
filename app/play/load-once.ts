import { useCallback, useEffect, useRef, useState } from "react";

/** A value loaded from the server: on its way (`again` after Try again), loaded, or failed. */
export type Loaded<T> = { status: "loading"; again?: true } | { status: "loaded"; value: T } | { status: "failed" };

/**
 * Loads a value once, when the component mounts, with Try again after a failure. A load still on its way is aborted
 * when the component goes or a new load starts, so an old answer never lands.
 */
export function useLoadOnce<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: "loading" });
  const inFlight = useRef<AbortController>(undefined);

  const start = useCallback(() => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    load(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setLoaded({ status: "loaded", value });
      },
      () => {
        if (!controller.signal.aborted) setLoaded({ status: "failed" });
      },
    );
  }, [load]);

  useEffect(() => {
    start();
    return () => {
      inFlight.current?.abort();
      inFlight.current = undefined;
    };
  }, [start]);

  const tryAgain = useCallback(() => {
    setLoaded({ status: "loading", again: true });
    start();
  }, [start]);

  return { loaded, tryAgain };
}

/** Resolves after `ms`, or rejects as soon as `signal` aborts. */
export function waitFor(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
