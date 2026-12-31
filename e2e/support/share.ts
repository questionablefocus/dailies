import type { Page } from "@playwright/test";

/** Stands in for the Web Share API from the next page load, recording what the page shares. */
export async function recordWebShares(page: Page) {
  await page.addInitScript(() => {
    navigator.share = async (data?: ShareData) => {
      (window as unknown as { shared?: ShareData }).shared = data;
    };
  });
}

/** What the page last shared through the Web Share API. */
export function sharedData(page: Page): Promise<ShareData | undefined> {
  return page.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
}

/** Forces the clipboard fallback path (no Web Share API) and records what the page copies. */
export async function copyInsteadOfSharing(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as unknown as { copiedText?: string }).copiedText = text;
        },
      },
    });
  });
}

/** What the page last copied via `copyInsteadOfSharing`. */
export function copiedText(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as unknown as { copiedText?: string }).copiedText);
}

/** Forces the clipboard fallback path to reject, proving the button reports the copy failure. */
export async function failClipboardWrite(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new DOMException("Permission denied", "NotAllowedError");
        },
      },
    });
  });
}

/** Makes Web Share reject with AbortError (user cancelled the share sheet) and spies on clipboard writes. */
export async function abortWebShare(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { clipboardCalls: number }).clipboardCalls = 0;
    navigator.share = async () => {
      throw new DOMException("Share cancelled", "AbortError");
    };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          (window as unknown as { clipboardCalls: number }).clipboardCalls += 1;
        },
      },
    });
  });
}

export function clipboardWriteCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { clipboardCalls?: number }).clipboardCalls ?? 0);
}
