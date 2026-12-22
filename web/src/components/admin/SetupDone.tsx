import { Check, Pencil, Plus } from "lucide-react";

import { Callout, type CalloutTone } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";
import { reviewErrorMessage } from "@/lib/errorMessages";
import { formatAreaName } from "@/lib/formatResearch";
import type { SourceReview } from "@/lib/sourceReview";

type SetupDoneProps = {
  pipelineId: string;
  isConfirmed: boolean;
  /** The admin's review of the sources; null where they can't be reviewed. */
  review: SourceReview | null;
  /** The areas with no page, which must get one, or go, before the sources are confirmed. */
  emptyAreas: string[];
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type ReviewButtonsProps = {
  review: SourceReview;
  canConfirm: boolean;
};

type NextStep = {
  tone: CalloutTone;
  title: string;
  text: string;
};

/** The end of research that worked: the pipeline's id, the admin's review, and what comes next. */
export function SetupDone(props: SetupDoneProps) {
  const { pipelineId, isConfirmed, emptyAreas, onSetUpAnother, onBackToPipelines } = props;
  const review = isConfirmed ? null : props.review;
  const isEditing = review?.isEditing === true;
  const next = nextStep(isConfirmed, isEditing, emptyAreas);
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

function ReviewButtons({ review, canConfirm }: ReviewButtonsProps) {
  return (
    <>
      <Button onClick={review.confirm} disabled={!canConfirm}>
        <Check />
        {review.isConfirming ? "Confirming…" : "Confirm sources"}
      </Button>
      <Button variant="outline" onClick={review.startEditing}>
        <Pencil />
        Edit sources
      </Button>
    </>
  );
}

function nextStep(isConfirmed: boolean, isEditing: boolean, emptyAreas: string[]): NextStep {
  if (isConfirmed) {
    return {
      tone: "pass",
      title: "Sources confirmed",
      text: "The checks will cite only these pages. Drafting them is the next step. It isn't built yet, so the pipeline waits at step 4.",
    };
  }

  if (isEditing) {
    return {
      tone: "info",
      title: "Editing the sources",
      text: "Make your changes below, then save them or cancel.",
    };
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
