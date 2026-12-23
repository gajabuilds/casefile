import { Plus } from "lucide-react";
import { useState } from "react";

import { ApproveButtons } from "@/components/admin/ApproveButtons";
import { Callout, type CalloutTone } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";
import { ruleReviewErrorMessage } from "@/lib/draftErrorMessages";
import { formatDate } from "@/lib/formatPipeline";
import { plural } from "@/lib/formatResearch";
import type { RuleReview } from "@/lib/ruleReview";

type RulesDoneProps = {
  pipelineId: string;
  review: RuleReview;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type NextStep = {
  tone: CalloutTone;
  title: string;
  text: string;
};

/** Rules drafted: the pipeline's id, and the admin's approval of them, or when they gave it. */
export function RulesDone(props: RulesDoneProps) {
  const { pipelineId, review, onSetUpAnother, onBackToPipelines } = props;
  const [hasClickedApprove, setHasClickedApprove] = useState(false);
  const isWaiting = review.approvedAt === null && !review.isEditing;
  const canApprove = isWaiting && review.ruleCount > 0;
  const isAsking = canApprove && hasClickedApprove;
  const next = nextStep(review, isAsking);
  const failure = review.approveFailure;
  const failureMessage = failure === null ? null : ruleReviewErrorMessage(failure.code);

  return (
    <>
      <p className="text-caption font-normal text-faint">
        Pipeline id <code className="font-mono break-all select-all">{pipelineId}</code>
      </p>

      <Callout tone={next.tone} title={next.title}>
        <p>{next.text}</p>
      </Callout>

      {failureMessage !== null && (
        <Callout tone="fail" title={failureMessage.title}>
          <p>{failure?.reason ?? failureMessage.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap gap-3">
        {canApprove && (
          <ApproveButtons
            review={review}
            isAsking={isAsking}
            onAsk={() => {
              setHasClickedApprove(true);
            }}
            onCancel={() => {
              setHasClickedApprove(false);
            }}
          />
        )}
        {!isAsking && (
          <>
            <Button variant="outline" onClick={onSetUpAnother}>
              <Plus />
              Set up another pipeline
            </Button>
            <Button variant="ghost" onClick={onBackToPipelines}>
              Back to pipelines
            </Button>
          </>
        )}
      </div>
    </>
  );
}

function nextStep(review: RuleReview, isAsking: boolean): NextStep {
  if (review.approvedAt !== null) {
    return {
      tone: "pass",
      title: `Approved on ${formatDate(review.approvedAt)}`,
      text: "The rules are locked. To change one, set up a new pipeline.",
    };
  }

  if (review.isEditing) {
    return {
      tone: "info",
      title: "Editing the rules",
      text: "Make your changes below, then save them or cancel.",
    };
  }

  if (review.ruleCount === 0) {
    return {
      tone: "review",
      title: "No rule to approve",
      text: "Each requirement below says why no document can prove it. Set up another pipeline.",
    };
  }

  if (isAsking) {
    return {
      tone: "review",
      title: `Approve ${plural(review.ruleCount, "rule")}?`,
      text: "Approving locks them. To change one later, set up a new pipeline.",
    };
  }

  return {
    tone: "review",
    title: "Next: approve the pipeline",
    text: "Read what the customer uploads and what Casefile checks. Edit a rule if it's wrong.",
  };
}
