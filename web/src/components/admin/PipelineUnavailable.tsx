import type { ApiError } from "@/api/client";
import { BackLink } from "@/components/admin/BackLink";
import { LoadFailed } from "@/components/admin/LoadFailed";
import { LoadingCard } from "@/components/admin/LoadingCard";
import { PageHeader } from "@/components/admin/PageHeader";
import { errorMessageFor } from "@/lib/errorMessages";

type PipelineUnavailableProps = {
  pipelineId: string;
  /** Null while the pipeline is still loading. */
  error: ApiError | null;
  onRetry: () => void;
  onBack: () => void;
};

// While the pipeline loads: about as many rows as the setup card has steps.
const LOADING_ROWS = 5;

/** A pipeline's page before its data is in: loading, not found, or failed to load with Retry. */
export function PipelineUnavailable(props: PipelineUnavailableProps) {
  const { pipelineId, error, onRetry, onBack } = props;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <BackLink label="Pipelines" onSelect={onBack} />
        <PageHeader title="KYC pipeline" description={pipelineId} />
      </div>

      <UnavailableContent error={error} onRetry={onRetry} />
    </div>
  );
}

function UnavailableContent({
  error,
  onRetry,
}: Pick<PipelineUnavailableProps, "error" | "onRetry">) {
  if (error === null) {
    return <LoadingCard label="Loading the pipeline" rows={LOADING_ROWS} />;
  }

  // Asking again for a pipeline that isn't there gets the same answer, so there's no Retry.
  const isMissing = error.code === "not_found";
  const retry = isMissing ? null : onRetry;

  return (
    <LoadFailed message={errorMessageFor(error.code)} traceId={error.traceId} onRetry={retry} />
  );
}
