import { Callout } from "@/components/admin/Callout";
import { Reference } from "@/components/admin/Reference";
import { SetupDone } from "@/components/admin/SetupDone";
import { SetupFailed } from "@/components/admin/SetupFailed";
import { SetupHeader } from "@/components/admin/SetupHeader";
import { SetupSteps } from "@/components/admin/SetupSteps";
import {
  type ErrorMessage,
  errorMessageFor,
  extractErrorMessage,
  saveErrorMessage,
} from "@/lib/errorMessages";
import { type SetupFailure, type SetupPhase, setupSteps } from "@/lib/setupSteps";
import { runningNoteFor } from "@/lib/setupText";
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

// The phases that show the pipeline's sources, with the admin's review where there is one.
const SOURCE_PHASES: SetupPhase[] = ["done", "save_failed", "extracted", "extract_failed"];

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

      <div className="px-4 py-5 sm:px-6">
        <SetupSteps steps={steps} />
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-5 sm:px-6">
        <Outcome {...props} />
        <Reference traceId={traceId} />
      </div>
    </section>
  );
}

function Outcome(props: OutcomeProps) {
  const { phase, pipelineId, failure, onRetry, onEditRequest, onSetUpAnother, onBackToPipelines } =
    props;
  const runningNote = runningNoteFor(phase);
  const hasSources = SOURCE_PHASES.includes(phase);

  if (runningNote !== null) {
    return (
      <Callout tone="info" title={runningNote.title}>
        <p>{runningNote.text}</p>
      </Callout>
    );
  }

  if (hasSources && pipelineId !== null) {
    return (
      <SetupDone
        pipelineId={pipelineId}
        isExtracted={phase === "extracted"}
        handBack={handBackMessage(phase, failure)}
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

/** Why reading the pages handed the sources back to the admin; null when it didn't. */
function handBackMessage(phase: SetupPhase, failure: SetupFailure | null): ErrorMessage | null {
  if (failure === null) {
    return null;
  }

  if (phase === "save_failed") {
    return saveErrorMessage(failure.code);
  }

  if (phase === "extract_failed") {
    return extractErrorMessage(failure.code);
  }

  return null;
}
