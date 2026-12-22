import type { Research, SetupPipelineRequest } from "@/api/builder";
import { BackLink } from "@/components/admin/BackLink";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequestSummary } from "@/components/admin/RequestSummary";
import { ResearchEditor } from "@/components/admin/ResearchEditor";
import { ResearchFindings } from "@/components/admin/ResearchFindings";
import { SetupProgress } from "@/components/admin/SetupProgress";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";
import { areasWithoutPage, type SourceReview } from "@/lib/sourceReview";

type SetupProgressViewProps = {
  title: string;
  phase: SetupPhase;
  request: Omit<SetupPipelineRequest, "sources">;
  /** The pages the admin gave; null when they aren't known, as the engine doesn't keep them. */
  sources: string[] | null;
  elapsedSeconds: number | null;
  pipelineId: string | null;
  research: Research | null;
  failure: SetupFailure | null;
  traceId: string | null;
  /** The admin's review of the sources; null where the sources can't be reviewed. */
  review: SourceReview | null;
  onRetry: (() => void) | null;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/** A setup on its way through the engine, beside the request it was given. */
export function SetupProgressView(props: SetupProgressViewProps) {
  const { title, request, sources, research, ...progress } = props;
  // Nothing is saved until the check passes, so leaving during it would lose the request. Once
  // saved, the pipeline is in the list, so the way back is there for every other phase.
  const canLeave = progress.phase !== "checking";
  const emptyAreas = research === null ? [] : areasWithoutPage(research.areas);
  const researchCard = researchCardFor(research, progress.review, progress.phase === "extracted");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {canLeave && <BackLink label="Pipelines" onSelect={progress.onBackToPipelines} />}
        <PageHeader
          title={title}
          description={`${request.product} · ${request.customer} · ${request.country}`}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_var(--container-xs)]">
        <div className="flex min-w-0 flex-col gap-6">
          <SetupProgress {...progress} emptyAreas={emptyAreas} />
          {researchCard}
        </div>
        <RequestSummary request={request} sources={sources} />
      </div>
    </div>
  );
}

/**
 * What research found: open to edit while the admin edits it, and to read otherwise, with each
 * area's requirements once step 5 has listed them.
 */
function researchCardFor(
  research: Research | null,
  review: SourceReview | null,
  showsRequirements: boolean,
) {
  if (research === null) {
    return null;
  }

  if (review?.isEditing === true) {
    return <ResearchEditor research={research} review={review} />;
  }

  return <ResearchFindings research={research} showsRequirements={showsRequirements} />;
}
