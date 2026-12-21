/** Formats a number of seconds as a stopwatch reads it: 0:07, 1:05, 12:30. */

const SECONDS_PER_MINUTE = 60;

/** Format whole seconds as minutes and two-digit seconds. */
export function formatDuration(totalSeconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(wholeSeconds / SECONDS_PER_MINUTE);
  const seconds = wholeSeconds % SECONDS_PER_MINUTE;
  const paddedSeconds = String(seconds).padStart(2, "0");

  return `${minutes}:${paddedSeconds}`;
}
