import { Plus, ShieldCheck } from "lucide-react";

import type { PipelineItem } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { FirstPipeline } from "@/components/admin/FirstPipeline";
import { LoadFailed } from "@/components/admin/LoadFailed";
import { LoadingCard } from "@/components/admin/LoadingCard";
import { PageHeader } from "@/components/admin/PageHeader";
import { PipelineExamples } from "@/components/admin/PipelineExamples";
import { PipelineList } from "@/components/admin/PipelineList";
import { Button } from "@/components/ui/button";
import { errorMessageFor } from "@/lib/errorMessages";
import { EMPTY_PIPELINE_FORM, type PipelineFormValues } from "@/lib/pipelineForm";

type PipelinesLandingProps = {
  /** Null until the list has loaded. */
  pipelines: PipelineItem[] | null;
  error: ApiError | null;
  onRetry: () => void;
  onOpenPipeline: (pipelineId: string) => void;
  onNewPipeline: (values: PipelineFormValues) => void;
};

// While the list loads: about as many rows as a demo has pipelines.
const LOADING_ROWS = 3;

/** The Pipelines page's start: every pipeline so far, or a welcome card before the first. */
export function PipelinesLanding(props: PipelinesLandingProps) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="KYC pipelines"
        description="Each pipeline turns one KYC process into checks that cite the regulation behind them. Nothing runs on a customer until you approve it."
      />

      <LandingContent {...props} />

      <p className="flex items-center gap-2 text-small text-faint">
        <ShieldCheck aria-hidden className="shrink-0" />
        Every check cites the page and quote it came from. A person approves every pipeline and
        every case.
      </p>
    </div>
  );
}

function LandingContent(props: PipelinesLandingProps) {
  const { pipelines, error, onRetry, onOpenPipeline, onNewPipeline } = props;

  if (error !== null) {
    const message = errorMessageFor(error.code);
    return <LoadFailed message={message} traceId={error.traceId} onRetry={onRetry} />;
  }

  if (pipelines === null) {
    return <LoadingCard label="Loading pipelines" rows={LOADING_ROWS} />;
  }

  const isEmpty = pipelines.length === 0;

  if (isEmpty) {
    return <FirstPipeline onNewPipeline={onNewPipeline} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          className="shadow-button"
          onClick={() => {
            onNewPipeline(EMPTY_PIPELINE_FORM);
          }}
        >
          <Plus />
          New pipeline
        </Button>
        <PipelineExamples onUseExample={onNewPipeline} />
      </div>

      <PipelineList pipelines={pipelines} onOpenPipeline={onOpenPipeline} />
    </div>
  );
}
