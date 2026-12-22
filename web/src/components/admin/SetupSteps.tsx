import { Check, LoaderCircle, Minus, X } from "lucide-react";

import { cn } from "@/lib/cn";
import type { SetupStep, StepState } from "@/lib/setupSteps";

type SetupStepsProps = {
  steps: SetupStep[];
};

type StepMarkerProps = {
  step: SetupStep;
};

// Every state has words as well as a colour and an icon.
const STATE_LABELS: Record<StepState, string> = {
  waiting: "Waiting",
  running: "Running",
  your_turn: "Your turn",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped",
  stopped: "Stopped",
  later: "Coming later",
};

const MARKER_CLASSES: Record<StepState, string> = {
  waiting: "border-border-strong bg-surface text-muted",
  running: "border-primary/30 bg-primary-soft text-primary",
  your_turn: "border-review/30 bg-review-soft text-review",
  done: "border-pass/30 bg-pass-soft text-pass",
  failed: "border-fail/30 bg-fail-soft text-fail",
  skipped: "border-border bg-subtle text-faint",
  stopped: "border-border bg-subtle text-faint",
  later: "border-dashed border-border-strong bg-surface text-faint",
};

// The state's words take its colour, beside the marker's icon, so colour is never the only signal.
const STATE_TEXT_CLASSES: Record<StepState, string> = {
  waiting: "text-muted",
  running: "text-primary",
  your_turn: "text-review",
  done: "text-pass",
  failed: "text-fail",
  skipped: "text-faint",
  stopped: "text-faint",
  later: "text-faint",
};

/**
 * The setup path in one row from md up, and a column below it: each step's marker, its title and
 * its state in words. Each step's description is there for screen readers; the row stays short.
 */
export function SetupSteps({ steps }: SetupStepsProps) {
  return (
    <ol className="grid gap-3 md:grid-cols-7 md:gap-2">
      {steps.map((step) => {
        const isLater = step.state === "later";

        return (
          <li
            key={step.number}
            className="group relative flex items-center gap-3 md:flex-col md:gap-2 md:text-center"
          >
            <span
              aria-hidden
              className="absolute top-4 left-1/2 hidden h-px w-full bg-border group-last:hidden md:block"
            />
            {/* An opaque ring under the marker, so the line between steps doesn't show through. */}
            <span aria-hidden className="relative rounded-full bg-surface">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-caption",
                  MARKER_CLASSES[step.state],
                )}
              >
                <StepMarker step={step} />
              </span>
            </span>

            <div className="flex min-w-0 flex-col md:items-center">
              <span className={cn("text-small font-semibold", isLater && "text-muted")}>
                <span className="sr-only">Step {step.number}: </span>
                {step.title}
              </span>
              <span className={cn("text-caption", STATE_TEXT_CLASSES[step.state])}>
                {STATE_LABELS[step.state]}
              </span>
              <span className="sr-only">{step.description}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StepMarker({ step }: StepMarkerProps) {
  if (step.state === "running") {
    return <LoaderCircle className="animate-spin" />;
  }

  if (step.state === "done") {
    return <Check />;
  }

  if (step.state === "failed") {
    return <X />;
  }

  if (step.state === "skipped" || step.state === "stopped") {
    return <Minus />;
  }

  return step.number;
}
