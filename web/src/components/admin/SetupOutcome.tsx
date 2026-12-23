import { Callout } from "@/components/admin/Callout";
import { RequirementsDone } from "@/components/admin/RequirementsDone";
import { RulesDone } from "@/components/admin/RulesDone";
import { SetupDone } from "@/components/admin/SetupDone";
import { SetupFailed } from "@/components/admin/SetupFailed";
import { errorMessageFor } from "@/lib/errorMessages";
import { handBackMessage } from "@/lib/handBackMessage";
import type { RuleReview } from "@/lib/ruleReview";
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
  /** The admin's review of the drafted rules; null where the page can't offer it. */
  ruleReview: RuleReview | null;
  /** The areas research found no page for. */
  emptyAreas: string[];
  onRetry: (() => void) | null;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

// The phases that show the pipeline's sources, with the admin's review where there is one.
const SOURCE_PHASES: SetupPhase[] = ["done", "save_failed", "extract_failed"];

// The phases where the listed requirements wait for the admin to ask for the rules.
const REQUIREMENT_PHASES: SetupPhase[] = ["extracted", "draft_failed"];

// The phases with drafted rules, for the admin to approve, or approved already.
const RULE_PHASES: SetupPhase[] = ["drafted", "approved"];

/**
 * What the setup card says under its steps: what the engine does while the admin waits, the
 * admin's next step once it has finished, or why it stopped.
 */
export function SetupOutcome(props: SetupOutcomeProps) {
  const { phase, pipelineId, failure, ruleReview, onSetUpAnother, onBackToPipelines } = props;
  const runningNote = runningNoteFor(phase);

  if (runningNote !== null) {
    return (
      <Callout tone="info" title={runningNote.title}>
        <p>{runningNote.text}</p>
      </Callout>
    );
  }

  if (RULE_PHASES.includes(phase) && pipelineId !== null && ruleReview !== null) {
    return (
      <RulesDone
        pipelineId={pipelineId}
        review={ruleReview}
        onSetUpAnother={onSetUpAnother}
        onBackToPipelines={onBackToPipelines}
      />
    );
  }

  if (REQUIREMENT_PHASES.includes(phase) && pipelineId !== null) {
    return (
      <RequirementsDone
        pipelineId={pipelineId}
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
