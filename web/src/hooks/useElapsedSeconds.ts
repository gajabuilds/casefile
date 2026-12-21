import { useEffect, useState } from "react";

// The counter shows whole seconds, so it only needs to change once a second.
const TICK_MS = 1000;

/** Whole seconds since `startedAt`: ticks while `isRunning`, and holds its last value after. */
export function useElapsedSeconds(startedAt: number, isRunning: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  // The clock is outside React: an interval keeps `now` in step with it while the work runs.
  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [isRunning]);

  // Right after a start, `now` can still be from before it: count that as zero, not negative.
  const elapsedMs = Math.max(0, now - startedAt);
  return Math.floor(elapsedMs / TICK_MS);
}
