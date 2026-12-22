import { Callout } from "@/components/admin/Callout";
import { Reference } from "@/components/admin/Reference";
import { SetupDone } from "@/components/admin/SetupDone";
import { SetupFailed } from "@/components/admin/SetupFailed";
import { SetupHeader } from "@/components/admin/SetupHeader";
import { SetupSteps } from "@/components/admin/SetupSteps";
import { errorMessageFor } from "@/lib/errorMessages";
import { type SetupFailure, type SetupPhase, setupSteps } from "@/lib/setupSteps";
import type { SourceReview } from "@/lib/sourceReview";

type SetupProgressProps = {
  phase: SetupPhase;
  elapsedSeconds: number | null;
  pipelineId: string | null;
  failure: SetupFailure | null;
  traceId: string | null;
  /** The admin's review of the sources, once research has found them; null where there's none. */
  review: SourceReview | null;
  /** The areas research found no page for. */
  emptyAreas: string[];
  onRetry: (() => void) | null;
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
  const { phase, pipelineId, failure, onRetry, onEditRequest, onSetUpAnother, onBackToPipelines } =
    props;
  const isChecking = phase === "ready" || phase === "checking";
  const hasSources = phase === "done" || phase === "saved" || phase === "save_failed";

  if (isChecking) {
    return (
      <Callout tone="info" title="Research starts once the request is accepted">
        <p>A request that isn&apos;t about KYC is turned down here, and nothing is saved.</p>
      </Callout>
    );
  }

  if (phase === "researching") {
    return (
      <Callout tone="info" title="Research runs in the background">
        <p>
          The request is saved. This page asks the engine every few seconds how research is going.
        </p>
      </Callout>
    );
  }

  if (phase === "saving") {
    return (
      <Callout tone="info" title="Saving runs in the background">
        <p>
          Casefile reads each page you confirmed and keeps a copy. This page asks the engine every
          few seconds how it&apos;s going.
        </p>
      </Callout>
    );
  }

  if (hasSources && pipelineId !== null) {
    return (
      <SetupDone
        pipelineId={pipelineId}
        isSaved={phase === "saved"}
        saveFailure={phase === "save_failed" ? failure : null}
        review={props.review}
        emptyAreas={props.emptyAreas}
        onSetUpAnother={onSetUpAnother}
        onBackToPipelines={onBackToPipelines}
      />
    );
  }

  // Sending a request again that isn't about KYC gets the same answer, so only editing helps.
  const retry = phase === "rejected" ? null : onRetry;
  const retryLabel = phase === "research_failed" ? "Try again" : "Retry";

  return (
    <SetupFailed
      message={errorMessageFor(failure?.code ?? "engine_error")}
      reason={failure?.reason ?? null}
      retryLabel={retryLabel}
      onRetry={retry}
      onEditRequest={onEditRequest}
    />
  );
}
