import { Callout } from "@/components/admin/Callout";
import { RequirementsDone } from "@/components/admin/RequirementsDone";
import { SetupDone } from "@/components/admin/SetupDone";
import { SetupFailed } from "@/components/admin/SetupFailed";
import {
  type ErrorMessage,
  errorMessageFor,
  extractErrorMessage,
  saveErrorMessage,
} from "@/lib/errorMessages";
import type { RuleDrafting, SetupFailure, SetupPhase } from "@/lib/setupSteps";
import { runningNoteFor } from "@/lib/setupText";
import type { SourceReview } from "@/lib/sourceReview";

type SetupOutcomeProps = {
  phase: SetupPhase;
  pipelineId: string | null;
  failure: SetupFailure | null;
  /** The admin's review of the sources, once research has found them; null where there's none. */
  review: SourceReview | null;
  /** Drafting the rules, once the requirements are listed; null where the page can't offer it. */
  drafting: RuleDrafting | null;
  /** The areas research found no page for. */
  emptyAreas: string[];
  onRetry: (() => void) | null;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

// The phases that show the pipeline's sources, with the admin's review where there is one.
const SOURCE_PHASES: SetupPhase[] = ["done", "save_failed", "extract_failed"];

// The phases after the requirements are listed: the rules are drafted from them next.
const RULE_PHASES: SetupPhase[] = ["extracted", "drafted", "draft_failed"];

/**
 * What the setup card says under its steps: what the engine does while the admin waits, the
 * admin's next step once it has finished, or why it stopped.
 */
export function SetupOutcome(props: SetupOutcomeProps) {
  const { phase, pipelineId, failure, onSetUpAnother, onBackToPipelines } = props;
  const runningNote = runningNoteFor(phase);

  if (runningNote !== null) {
    return (
      <Callout tone="info" title={runningNote.title}>
        <p>{runningNote.text}</p>
      </Callout>
    );
  }

  if (RULE_PHASES.includes(phase) && pipelineId !== null) {
    return (
      <RequirementsDone
        pipelineId={pipelineId}
        isDrafted={phase === "drafted"}
        failure={failure}
        drafting={props.drafting}
        onSetUpAnother={onSetUpAnother}
        onBackToPipelines={onBackToPipelines}
      />
    );
  }

  if (SOURCE_PHASES.includes(phase) && pipelineId !== null) {
    return (
      <SetupDone
        pipelineId={pipelineId}
        handBack={handBackMessage(phase, failure)}
        review={props.review}
        emptyAreas={props.emptyAreas}
        onSetUpAnother={onSetUpAnother}
        onBackToPipelines={onBackToPipelines}
      />
    );
  }

  // Sending a request again that isn't about KYC gets the same answer, so only editing helps.
  const retry = phase === "rejected" ? null : props.onRetry;
  const retryLabel = phase === "research_failed" ? "Try again" : "Retry";

  return (
    <SetupFailed
      message={errorMessageFor(failure?.code ?? "engine_error")}
      reason={failure?.reason ?? null}
      retryLabel={retryLabel}
      onRetry={retry}
      onEditRequest={props.onEditRequest}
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
