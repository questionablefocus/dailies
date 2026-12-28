/** What saving needs from a game's rules about its progress on one puzzle. */
export interface ProgressRules<Progress> {
  /** Reads progress from the server or this browser, which may be stale or corrupt: undefined unless it's valid. */
  parse(value: unknown): Progress | undefined;
  /** True when `next` only adds to `saved`. The server refuses to save anything else. */
  extendsProgress(saved: Progress, next: Progress): boolean;
  /**
   * Progress that extends `saved` and keeps what it can of `unsaved`, made elsewhere (another tab, device or offline)
   * and not extending `saved`. Games whose progress can't be merged return `saved`: the server wins.
   */
  reconcile(saved: Progress, unsaved: Progress): Progress;
}

/** Builds the rules for one puzzle from its definition, or undefined if the definition isn't valid. */
export type ProgressRulesFor<Progress> = (definition: unknown) => ProgressRules<Progress> | undefined;

/** Where to carry on from: this browser's progress if it extends the server's, otherwise the two reconciled. */
export function progressToResume<Progress>(
  rules: ProgressRules<Progress>,
  server: Progress | undefined,
  browser: Progress,
): Progress {
  if (server === undefined || rules.extendsProgress(server, browser)) return browser;
  return rules.reconcile(server, browser);
}

/** True when `progress` has something the server's progress doesn't. */
export function isAheadOf<Progress>(
  rules: ProgressRules<Progress>,
  server: Progress | undefined,
  progress: Progress,
): boolean {
  return server === undefined || !rules.extendsProgress(progress, server);
}
