import { Plus } from "lucide-react";

import { Callout, type CalloutTone } from "@/components/admin/Callout";
import { ReviewButtons } from "@/components/admin/ReviewButtons";
import { Button } from "@/components/ui/button";
import { type ErrorMessage, reviewErrorMessage } from "@/lib/errorMessages";
import { formatAreaName } from "@/lib/formatResearch";
import type { SourceReview } from "@/lib/sourceReview";

type SetupDoneProps = {
  pipelineId: string;
  /** Whether each area's requirements are listed, so nothing is left to review. */
  isExtracted: boolean;
  /** Why reading the pages handed the sources back to the admin; null when it didn't. */
  handBack: ErrorMessage | null;
  /** The admin's review of the sources; null where they can't be reviewed. */
  review: SourceReview | null;
  /** The areas with no page, which must get one, or go, before the sources are confirmed. */
  emptyAreas: string[];
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

type NextStepInput = Pick<SetupDoneProps, "isExtracted" | "handBack" | "emptyAreas"> & {
  isEditing: boolean;
};

type NextStep = {
  tone: CalloutTone;
  title: string;
  text: string;
};

/** Research that worked: the pipeline's id, the admin's review of the sources, and what's next. */
export function SetupDone(props: SetupDoneProps) {
  const { pipelineId, isExtracted, handBack, emptyAreas, onSetUpAnother, onBackToPipelines } =
    props;
  const review = isExtracted ? null : props.review;
  const isEditing = review?.isEditing === true;
  const next = nextStep({ isExtracted, isEditing, handBack, emptyAreas });
  const canConfirm = emptyAreas.length === 0 && review?.isConfirming !== true;
  const failure = review?.confirmFailure ?? null;
  const failureMessage = failure === null ? null : reviewErrorMessage(failure.code);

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

function nextStep({ isExtracted, isEditing, handBack, emptyAreas }: NextStepInput): NextStep {
  if (isExtracted) {
    return {
      tone: "pass",
      title: "Requirements ready",
      text: "Answer the questions below. Drafting the checks comes next, and isn't built yet.",
    };
  }

  if (isEditing) {
    return {
      tone: "info",
      title: "Editing the sources",
      text: "Make your changes below, then save them or cancel.",
    };
  }

  if (handBack !== null) {
    return { tone: "fail", title: handBack.title, text: handBack.action };
  }

  if (emptyAreas.length > 0) {
    const names = emptyAreas.map(formatAreaName).join(", ");
    return {
      tone: "review",
      title: "Next: review the sources",
      text: `No official page found for ${names}. Add one in Edit sources, or remove the area.`,
    };
  }

  return {
    tone: "review",
    title: "Next: review the sources",
    text: "Check the areas and pages below, and edit them if needed. Checks cite only the pages you confirm.",
  };
}
