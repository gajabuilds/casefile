/**
 * The app's one way to log, and the only file allowed to use the console.
 * Log ids, codes and counts. Never form values, document contents or personal data.
 */

/** Plain values that are safe to log: ids, codes, counts. */
export type LogFields = Record<string, string | number | boolean | null>;

/** Write to the browser console, in one place, so logging can move later without hunting. */
export const logger = {
  /** Something failed. `event` is a stable snake_case name, like the engine's error codes. */
  error(event: string, fields: LogFields = {}) {
    console.error(`[casefile] ${event}`, fields);
  },
};

/** Log a page that crashed, by its kind only: its message could hold what the user typed. */
export function logCrash(error: unknown) {
  const name = error instanceof Error ? error.name : "unknown";
  logger.error("page_crashed", { name });
}
