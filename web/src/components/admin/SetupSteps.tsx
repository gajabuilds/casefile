import { Check, LoaderCircle, Minus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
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

const BADGE_CLASSES: Record<StepState, string> = {
  waiting: "border-border bg-subtle text-muted",
  running: "bg-primary-soft text-primary",
  your_turn: "bg-review-soft text-review",
  done: "bg-pass-soft text-pass",
  failed: "bg-fail-soft text-fail",
  skipped: "border-border bg-subtle text-faint",
  stopped: "border-border bg-subtle text-faint",
  later: "border-dashed border-border-strong bg-transparent text-faint",
};

/** The setup path as a vertical stepper: each step's number or icon, its title and its state. */
export function SetupSteps({ steps }: SetupStepsProps) {
  return (
    <ol className="flex flex-col">
      {steps.map((step) => {
        const isLater = step.state === "later";

        return (
          <li key={step.number} className="group relative flex gap-4 pb-6 last:pb-0">
            <span
              aria-hidden
              className="absolute top-8 bottom-0 left-4 w-px -translate-x-1/2 bg-border group-last:hidden"
            />
            <span
              aria-hidden
              className={cn(
                "relative flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-caption",
                MARKER_CLASSES[step.state],
              )}
            >
              <StepMarker step={step} />
            </span>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
                <span className={cn("font-semibold", isLater && "text-muted")}>
                  <span className="sr-only">Step {step.number}: </span>
                  {step.title}
                </span>
                <Badge variant="outline" className={BADGE_CLASSES[step.state]}>
                  {STATE_LABELS[step.state]}
                </Badge>
              </div>
              <p className="text-control text-muted">{step.description}</p>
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
