import type { Research, SetupPipelineRequest } from "@/api/builder";
import { BackLink } from "@/components/admin/BackLink";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequestSummary } from "@/components/admin/RequestSummary";
import { ResearchFindings } from "@/components/admin/ResearchFindings";
import { SetupProgress } from "@/components/admin/SetupProgress";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";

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
          <SetupProgress {...progress} />
          {research !== null && <ResearchFindings research={research} />}
        </div>
        <RequestSummary request={request} sources={sources} />
      </div>
    </div>
  );
}
