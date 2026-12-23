import { Reference } from "@/components/admin/Reference";
import { SetupHeader } from "@/components/admin/SetupHeader";
import { SetupOutcome } from "@/components/admin/SetupOutcome";
import { SetupSteps } from "@/components/admin/SetupSteps";
import type { RuleReview } from "@/lib/ruleReview";
import {
  type RuleDrafting,
  type SetupFailure,
  type SetupPhase,
  setupSteps,
} from "@/lib/setupSteps";
import type { SourceReview } from "@/lib/sourceReview";

type SetupProgressProps = {
  phase: SetupPhase;
  elapsedSeconds: number | null;
  pipelineId: string | null;
  failure: SetupFailure | null;
  traceId: string | null;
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

/** The setup path while the engine works, and how it ended: the new id, or why it stopped. */
export function SetupProgress(props: SetupProgressProps) {
  const { elapsedSeconds, traceId, ...outcome } = props;
  const steps = setupSteps(outcome.phase);

  return (
    <section
      aria-label="Setup progress"
      className="flex flex-col rounded-lg border border-border bg-surface shadow-card"
    >
      <SetupHeader phase={outcome.phase} elapsedSeconds={elapsedSeconds} />

      <div className="px-4 py-5 sm:px-6">
        <SetupSteps steps={steps} />
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-5 sm:px-6">
        <SetupOutcome {...outcome} />
        <Reference traceId={traceId} />
      </div>
    </section>
  );
}
