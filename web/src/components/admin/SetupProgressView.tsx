import type { Research, SetupPipelineRequest } from "@/api/builder";
import { BackLink } from "@/components/admin/BackLink";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequestSummary } from "@/components/admin/RequestSummary";
import { ResearchFindings } from "@/components/admin/ResearchFindings";
import { SetupProgress } from "@/components/admin/SetupProgress";
import { isSetupRunning, type SetupFailure, type SetupPhase } from "@/lib/setupSteps";

type SetupProgressViewProps = {
  phase: SetupPhase;
  request: SetupPipelineRequest;
  elapsedSeconds: number;
  pipelineId: string | null;
  research: Research | null;
  failure: SetupFailure | null;
  traceId: string | null;
  onRetry: () => void;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/** A setup on its way through the engine, beside the request it was given. */
export function SetupProgressView({ request, research, ...progress }: SetupProgressViewProps) {
  // Leaving mid-setup would lose track of it, so the way back appears once it has ended.
  const isRunning = isSetupRunning(progress.phase);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {!isRunning && <BackLink label="Pipelines" onSelect={progress.onBackToPipelines} />}
        <PageHeader
          title="New KYC pipeline"
          description={`${request.product} · ${request.customer} · ${request.country}`}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_var(--container-xs)]">
        <div className="flex min-w-0 flex-col gap-6">
          <SetupProgress {...progress} />
          {research !== null && <ResearchFindings research={research} />}
        </div>
        <RequestSummary request={request} />
      </div>
    </div>
  );
}
