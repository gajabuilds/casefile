import type { ApiError } from "@/api/client";
import { Callout } from "@/components/admin/Callout";
import { Reference } from "@/components/admin/Reference";
import { SetupDone } from "@/components/admin/SetupDone";
import { SetupFailed } from "@/components/admin/SetupFailed";
import { SetupHeader } from "@/components/admin/SetupHeader";
import { SetupSteps } from "@/components/admin/SetupSteps";
import { errorMessageFor } from "@/lib/errorMessages";
import { type SetupPhase, setupSteps } from "@/lib/setupSteps";

type SetupProgressProps = {
  phase: SetupPhase;
  elapsedSeconds: number;
  pipelineId: string | null;
  error: ApiError | null;
  traceId: string | null;
  onRetry: () => void;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type OutcomeProps = Omit<SetupProgressProps, "elapsedSeconds" | "traceId">;

/** The setup path while the engine works, and how it ended: the new id, or why it stopped. */
export function SetupProgress(props: SetupProgressProps) {
  const { phase, elapsedSeconds, traceId } = props;
  const steps = setupSteps(phase);

  return (
    <section
      aria-label="Setup progress"
      className="flex flex-col rounded-lg border border-border bg-surface shadow-card"
    >
      <SetupHeader phase={phase} elapsedSeconds={elapsedSeconds} />

      <div className="p-6 sm:px-8">
        <SetupSteps steps={steps} />
      </div>

      <div className="flex flex-col gap-4 border-t border-border p-6 sm:px-8">
        <Outcome {...props} />
        <Reference traceId={traceId} />
      </div>
    </section>
  );
}

function Outcome(props: OutcomeProps) {
  const { phase, pipelineId, error, onRetry, onEditRequest, onSetUpAnother, onBackToPipelines } =
    props;
  const isRunning = phase === "ready" || phase === "running";

  if (isRunning) {
    return (
      <Callout tone="info" title="Both steps run in one call">
        <p>
          The engine checks the request, then researches it, and answers once both are over. Until
          then, both steps show as running.
        </p>
      </Callout>
    );
  }

  if (phase === "done" && pipelineId !== null) {
    return (
      <SetupDone
        pipelineId={pipelineId}
        onSetUpAnother={onSetUpAnother}
        onBackToPipelines={onBackToPipelines}
      />
    );
  }

  const code = error?.code ?? "engine_error";
  const canRetry = phase !== "rejected";
  const retryLabel = phase === "research_failed" ? "Try again" : "Retry";

  return (
    <SetupFailed
      message={errorMessageFor(code)}
      reason={error?.reason ?? null}
      canRetry={canRetry}
      retryLabel={retryLabel}
      onRetry={onRetry}
      onEditRequest={onEditRequest}
    />
  );
}
