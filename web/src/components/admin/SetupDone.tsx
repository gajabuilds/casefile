import { Plus } from "lucide-react";

import { Callout, type CalloutTone } from "@/components/admin/Callout";
import { ReviewButtons } from "@/components/admin/ReviewButtons";
import { Button } from "@/components/ui/button";
import { reviewErrorMessage, saveErrorMessage } from "@/lib/errorMessages";
import { formatAreaName } from "@/lib/formatResearch";
import type { SetupFailure } from "@/lib/setupSteps";
import type { SourceReview } from "@/lib/sourceReview";

type SetupDoneProps = {
  pipelineId: string;
  /** Whether every page has its saved copy, so nothing is left to review. */
  isSaved: boolean;
  /** Why saving the pages handed the sources back to the admin; null when it didn't. */
  saveFailure: SetupFailure | null;
  /** The admin's review of the sources; null where they can't be reviewed. */
  review: SourceReview | null;
  /** The areas with no page, which must get one, or go, before the sources are confirmed. */
  emptyAreas: string[];
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type NextStepInput = Pick<SetupDoneProps, "isSaved" | "saveFailure" | "emptyAreas"> & {
  isEditing: boolean;
};

type NextStep = {
  tone: CalloutTone;
  title: string;
  text: string;
};

/** Research that worked: the pipeline's id, the admin's review of the sources, and what's next. */
export function SetupDone(props: SetupDoneProps) {
  const { pipelineId, isSaved, saveFailure, emptyAreas, onSetUpAnother, onBackToPipelines } = props;
  const review = isSaved ? null : props.review;
  const isEditing = review?.isEditing === true;
  const next = nextStep({ isSaved, isEditing, saveFailure, emptyAreas });
  const canConfirm = emptyAreas.length === 0 && review?.isConfirming !== true;
  const failure = review?.confirmFailure ?? null;
  const failureMessage = failure === null ? null : reviewErrorMessage(failure.code);

  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="text-caption text-faint">Pipeline id</span>
        <code className="w-fit max-w-full rounded-sm border border-border bg-subtle px-3 py-2 font-mono text-quote break-all select-all">
          {pipelineId}
        </code>
      </div>

      <Callout tone={next.tone} title={next.title}>
        <p>{next.text}</p>
      </Callout>

      {failureMessage !== null && (
        <Callout tone="fail" title={failureMessage.title}>
          <p>{failure?.reason ?? failureMessage.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap gap-3">
        {review !== null && !isEditing && <ReviewButtons review={review} canConfirm={canConfirm} />}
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

function nextStep({ isSaved, isEditing, saveFailure, emptyAreas }: NextStepInput): NextStep {
  if (isSaved) {
    return {
      tone: "pass",
      title: "Pages saved",
      text: "Every page you confirmed has a saved copy, so each quote can be checked against it. Drafting the checks is the next step. It isn't built yet, so the pipeline waits at step 5.",
    };
  }

  if (isEditing) {
    return {
      tone: "info",
      title: "Editing the sources",
      text: "Make your changes below, then save them or cancel.",
    };
  }

  if (saveFailure !== null) {
    const message = saveErrorMessage(saveFailure.code);
    return { tone: "fail", title: message.title, text: message.action };
  }

  if (emptyAreas.length > 0) {
    const names = emptyAreas.map(formatAreaName).join(", ");
    return {
      tone: "review",
      title: "Next: review the sources",
      text: `No official page was found for ${names}. Add one with Edit sources, or remove the area, before you confirm.`,
    };
  }

  return {
    tone: "review",
    title: "Next: review the sources",
    text: "Check the KYC areas and pages below. Edit them if something is wrong, then confirm them: the checks will cite only the pages you confirm.",
  };
}
