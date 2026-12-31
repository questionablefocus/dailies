import { Outlet } from "react-router";

import { sendOpenPuzzlesProgress } from "../play/progress-saver";
import type { Route } from "./+types/pages-showing-progress";

/**
 * How long a page showing the player's progress waits for the open puzzle's moves to be sent before reading anyway:
 * long enough for a save on a slow connection, short enough that a stuck one doesn't hold up the page.
 */
const SEND_BEFORE_READING_TIMEOUT_MS = 3_000;

/**
 * The pages that show the player's progress (the home page, stats). On an in-app navigation React Router runs a
 * page's loader before the game page being left unmounts, so the game's last moves might not have been sent yet: the
 * open puzzle's saver sends them first, keeping its own waits. A first page load has no open puzzle.
 */
export const clientMiddleware: Route.ClientMiddlewareFunction[] = [
  async (_, next) => {
    await sendOpenPuzzlesProgress({ giveUpAfterMs: SEND_BEFORE_READING_TIMEOUT_MS });
    return next();
  },
];

export default function PagesShowingProgress() {
  return <Outlet />;
}
