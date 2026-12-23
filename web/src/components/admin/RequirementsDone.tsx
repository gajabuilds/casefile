import { ListChecks, Plus } from "lucide-react";

import { Callout, type CalloutTone } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";
import { draftErrorMessage } from "@/lib/draftErrorMessages";
import type { RuleDrafting, SetupFailure } from "@/lib/setupSteps";

type RequirementsDoneProps = {
  pipelineId: string;
  /** Whether the rules are drafted, so there is nothing left to draft. */
  isDrafted: boolean;
  /** Why drafting handed the requirements back; null when it didn't. */
  failure: SetupFailure | null;
  /** Drafting the rules; null where the page can't offer it. */
  drafting: RuleDrafting | null;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type NextStep = {
  tone: CalloutTone;
  title: string;
  text: string;
};

/** Requirements listed: the pipeline's id, how drafting ended, and a button to draft the rules again. */
export function RequirementsDone(props: RequirementsDoneProps) {
  const { pipelineId, isDrafted, failure, drafting, onSetUpAnother, onBackToPipelines } = props;
  const next = nextStep(isDrafted, failure);
  const startFailure = drafting?.startFailure ?? null;
  const startMessage = startFailure === null ? null : draftErrorMessage(startFailure.code);
  const canDraft = drafting !== null && !isDrafted;
  const isStarting = drafting?.isStarting === true;
  const draftLabel = failure === null ? "Draft rules" : "Draft again";

  return (
    <>
      <p className="text-caption font-normal text-faint">
        Pipeline id <code className="font-mono break-all select-all">{pipelineId}</code>
      </p>

      <Callout tone={next.tone} title={next.title}>
        <p>{next.text}</p>
      </Callout>

      {startMessage !== null && (
        <Callout tone="fail" title={startMessage.title}>
          <p>{startFailure?.reason ?? startMessage.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap gap-3">
        {canDraft && (
          <Button onClick={drafting.start} disabled={isStarting}>
            <ListChecks />
            {isStarting ? "Starting…" : draftLabel}
          </Button>
        )}
        <Button variant="outline" onClick={onSetUpAnother}>
          <Plus />
          Set up another pipeline
        </Button>
        <Button variant="ghost" onClick={onBackToPipelines}>
          Back to pipelines
        </Button>
      </div>
    </>
  );
}

function nextStep(isDrafted: boolean, failure: SetupFailure | null): NextStep {
  if (isDrafted) {
    return {
      tone: "pass",
      title: "Rules drafted",
      text: "Read what the customer uploads and what Casefile checks. Approving isn't built yet.",
    };
  }

  if (failure !== null) {
    const message = draftErrorMessage(failure.code);
    return { tone: "fail", title: message.title, text: message.action };
  }

  return {
    tone: "review",
    title: "Next: draft the rules",
    text: "Casefile drafts a check from each requirement. Open questions below don't stop it.",
  };
}
