import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";

import { SetupClock } from "@/components/admin/SetupClock";
import { cn } from "@/lib/cn";
import type { SetupPhase } from "@/lib/setupSteps";
import { type HeaderTone, setupHeaderFor } from "@/lib/setupText";

type SetupHeaderProps = {
  phase: SetupPhase;
  elapsedSeconds: number | null;
};

const ICONS = { running: LoaderCircle, done: CircleCheck, failed: CircleX };

const ICON_CLASSES: Record<HeaderTone, string> = {
  running: "bg-primary-soft text-primary",
  done: "bg-pass-soft text-pass",
  failed: "bg-fail-soft text-fail",
};

/**
 * The status line at the top of the setup card: an icon for the state, what is happening, and a
 * real clock. The clock is left out when the time isn't known, such as for a pipeline opened
 * after it ended.
 */
export function SetupHeader({ phase, elapsedSeconds }: SetupHeaderProps) {
  const { tone, title, subtitle } = setupHeaderFor(phase);
  const Icon = ICONS[tone];
  const isRunning = tone === "running";
  const hasClock = elapsedSeconds !== null;

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 sm:px-6">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md",
          ICON_CLASSES[tone],
        )}
      >
        <Icon size={16} aria-hidden className={cn(isRunning && "animate-spin")} />
      </span>

      <div aria-live="polite" className="flex min-w-0 flex-1 flex-col">
        <h2 className="text-control font-semibold">{title}</h2>
        <p className="text-small text-muted">{subtitle}</p>
      </div>

      {hasClock && <SetupClock isRunning={isRunning} elapsedSeconds={elapsedSeconds} />}
    </div>
  );
}
