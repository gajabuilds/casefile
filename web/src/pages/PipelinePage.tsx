import { useState } from "react";

import type { FetchPipelineResponse } from "@/api/builder";
import { PipelineUnavailable } from "@/components/admin/PipelineUnavailable";
import { SetupProgressView } from "@/components/admin/SetupProgressView";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { usePipelineProgress } from "@/hooks/usePipelineProgress";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { type PipelineFormValues, toPipelineFormValues } from "@/lib/pipelineForm";
import { isSetupRunning, type SetupFailure, type SetupPhase } from "@/lib/setupSteps";

type PipelinePageProps = {
  pipelineId: string;
  /** The trace id of the call that created the pipeline: known only in the tab that sent it. */
  traceId: string | null;
  onBack: () => void;
  onEditRequest: (values: PipelineFormValues) => void;
  onSetUpAnother: () => void;
};

type OpenedPipelineProps = Omit<PipelinePageProps, "pipelineId"> & {
  pipeline: FetchPipelineResponse;
  phase: SetupPhase;
  failure: SetupFailure | null;
  onRetry: () => void;
};

/** One pipeline's own page, at its own address: where its setup stands, and what research found. */
export function PipelinePage({ pipelineId, ...actions }: PipelinePageProps) {
  const { pipeline, phase, failure, error, retry } = usePipelineProgress(pipelineId);
  useScrollToTop(pipelineId);

  if (pipeline === undefined) {
    return (
      <PipelineUnavailable
        pipelineId={pipelineId}
        error={error}
        onRetry={retry}
        onBack={actions.onBack}
      />
    );
  }

  return (
    <OpenedPipeline
      pipeline={pipeline}
      phase={phase}
      failure={failure}
      onRetry={retry}
      {...actions}
    />
  );
}

function OpenedPipeline(props: OpenedPipelineProps) {
  const { pipeline, phase, failure, traceId, onRetry, onBack, onEditRequest, onSetUpAnother } =
    props;
  const isRunning = isSetupRunning(phase);
  // How long research took is known only if this page watched it run. A pipeline opened after
  // its research ended has no clock: the time since it was created would be wrong.
  const [hasWatchedResearch] = useState(isRunning);
  const elapsedSeconds = useElapsedSeconds(Date.parse(pipeline.createdAt), isRunning);
  // Researching the same pipeline again isn't built yet. A read that failed can be tried again.
  const hasResearchFailed = pipeline.status === "failed";

  return (
    <SetupProgressView
      title="KYC pipeline"
      phase={phase}
      request={pipeline}
      sources={null}
      elapsedSeconds={hasWatchedResearch ? elapsedSeconds : null}
      pipelineId={pipeline.pipelineId}
      research={pipeline.research}
      failure={failure}
      traceId={traceId}
      onRetry={hasResearchFailed ? null : onRetry}
      onEditRequest={() => {
        onEditRequest(toPipelineFormValues(pipeline));
      }}
      onSetUpAnother={onSetUpAnother}
      onBackToPipelines={onBack}
    />
  );
}
