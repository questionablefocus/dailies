import { sendAllUnsentProgress } from "./progress-saver";

/**
 * How long a page waits for unsent progress before reading anyway: long enough for a save on a slow connection, short
 * enough that a stuck one doesn't hold up the page.
 */
const SEND_BEFORE_READING_TIMEOUT_MS = 3_000;

/**
 * A `clientLoader` for pages that show the player's progress (the home page, stats): on an in-app navigation, React
 * Router runs it before the game page being left unmounts, so the game's last moves may not have been sent yet. It
 * sends them first, then reads the page from the server. A first page load is still the server's.
 */
export async function afterSendingUnsentProgress<PageData>({
  serverLoader,
}: {
  serverLoader: () => Promise<PageData>;
}): Promise<PageData> {
  await sendAllUnsentProgress({ giveUpAfterMs: SEND_BEFORE_READING_TIMEOUT_MS });
  return serverLoader();
}
