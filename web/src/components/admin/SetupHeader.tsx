import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/formatDuration";
import type { SetupPhase } from "@/lib/setupSteps";

type SetupHeaderProps = {
  phase: SetupPhase;
  elapsedSeconds: number | null;
};

type ClockProps = {
  isRunning: boolean;
  elapsedSeconds: number;
};

type Tone = "running" | "done" | "failed";

type HeaderText = {
  tone: Tone;
  title: string;
  subtitle: string;
};

const CHECKING: HeaderText = {
  tone: "running",
  title: "Checking your request",
  subtitle: "A few seconds. Keep this page open.",
};

const HEADERS: Record<SetupPhase, HeaderText> = {
  ready: CHECKING,
  checking: CHECKING,
  researching: {
    tone: "running",
    title: "Researching official sources",
    subtitle: "Usually a minute or two. It carries on if you leave this page.",
  },
  done: {
    tone: "done",
    title: "Pipeline set up",
    subtitle: "The request is about KYC, and its official sources are researched.",
  },
  rejected: {
    tone: "failed",
    title: "Request not accepted",
    subtitle: "Step 1 found the request isn't about KYC, so research didn't run.",
  },
  check_failed: {
    tone: "failed",
    title: "Setup stopped at the check",
    subtitle: "Step 1 couldn't finish checking the request, so research didn't run.",
  },
  research_failed: {
    tone: "failed",
    title: "Setup stopped at research",
    subtitle: "The request passed step 1. Step 2 stopped before it finished.",
  },
  interrupted: {
    tone: "failed",
    title: "Setup stopped",
    subtitle: "The engine didn't answer, so no step is known to be done.",
  },
};

const ICONS = { running: LoaderCircle, done: CircleCheck, failed: CircleX };

const ICON_CLASSES: Record<Tone, string> = {
  running: "bg-primary-soft text-primary",
  done: "bg-pass-soft text-pass",
  failed: "bg-fail-soft text-fail",
};

/**
 * The top of the setup card: an icon for the state, what is happening, and a real clock. The
 * clock is left out when the time isn't known, such as for a pipeline opened after it ended.
 */
export function SetupHeader({ phase, elapsedSeconds }: SetupHeaderProps) {
  const { tone, title, subtitle } = HEADERS[phase];
  const Icon = ICONS[tone];
  const isRunning = tone === "running";
  const hasClock = elapsedSeconds !== null;

  return (
    <div className="flex flex-wrap items-start gap-4 border-b border-border p-6 sm:px-8">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-md",
          ICON_CLASSES[tone],
        )}
      >
        <Icon size={20} aria-hidden className={cn(isRunning && "animate-spin")} />
      </span>

      <div aria-live="polite" className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-heading">{title}</h2>
        <p className="text-control text-muted">{subtitle}</p>
      </div>

      {hasClock && <Clock isRunning={isRunning} elapsedSeconds={elapsedSeconds} />}
    </div>
  );
}

function Clock({ isRunning, elapsedSeconds }: ClockProps) {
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
