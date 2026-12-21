import type { SetupPipelineRequest } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { BackLink } from "@/components/admin/BackLink";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequestSummary } from "@/components/admin/RequestSummary";
import { SetupProgress } from "@/components/admin/SetupProgress";
import type { SetupPhase } from "@/lib/setupSteps";

type SetupProgressViewProps = {
  phase: SetupPhase;
  request: SetupPipelineRequest;
  elapsedSeconds: number;
  pipelineId: string | null;
  error: ApiError | null;
  traceId: string | null;
  onRetry: () => void;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/** A setup on its way through the engine, beside the request it was given. */
export function SetupProgressView({ request, ...progress }: SetupProgressViewProps) {
  // Leaving mid-setup would lose the answer, so the way back appears once the engine answers.
  const isRunning = progress.phase === "running";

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
        <SetupProgress {...progress} />
        <RequestSummary request={request} />
      </div>
    </div>
  );
}
