import { formatDuration } from "@/lib/formatDuration";

type SetupClockProps = {
  isRunning: boolean;
  elapsedSeconds: number;
};

/** How long the setup has taken so far, or took: a timer that screen readers can read. */
export function SetupClock({ isRunning, elapsedSeconds }: SetupClockProps) {
  const clockLabel = isRunning ? "Elapsed" : "Took";
  const duration = formatDuration(elapsedSeconds);

  return (
    <div role="timer" aria-label={`${clockLabel}: ${duration}`} className="flex flex-col items-end">
      <span aria-hidden className="font-mono text-title font-medium tabular-nums">
        {duration}
      </span>
      <span aria-hidden className="text-caption text-faint">
        {clockLabel}
      </span>
    </div>
  );
}
