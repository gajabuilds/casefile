import { useState } from "react";

import type { FetchPipelineResponse } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { PipelineUnavailable } from "@/components/admin/PipelineUnavailable";
import { SetupProgressView } from "@/components/admin/SetupProgressView";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { usePipelineProgress } from "@/hooks/usePipelineProgress";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { useSourceReview } from "@/hooks/useSourceReview";
import { useStartDrafting } from "@/hooks/useStartDrafting";
import { useStartResearch } from "@/hooks/useStartResearch";
import {
  type PipelineFormValues,
  toPipelineFormValues,
  toPipelineRequest,
} from "@/lib/pipelineForm";
import { isSetupRunning, type SetupFailure, type SetupPhase } from "@/lib/setupSteps";

type PipelinePageProps = {
  pipelineId: string;
  /** The trace id of the call that created the pipeline: known only in the tab that sent it. */
  traceId: string | null;
  /** When this tab started the pipeline's research, for its clock; null when it didn't. */
  researchStartedAt: number | null;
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
  const { pipeline, phase, failure, onRetry, onBack, onEditRequest, onSetUpAnother } = props;
  const research = useStartResearch();
  const review = useSourceReview(pipeline.pipelineId);
  const drafting = useStartDrafting(pipeline.pipelineId);
  const isRunning = isSetupRunning(phase);
  // How long research takes is known only from when this tab saw it start. A pipeline opened
  // mid-research counts from its creation; one opened after its research ended has no clock.
  const [clockStartedAt, setClockStartedAt] = useState(() => {
    const openedRunningAt = isRunning ? Date.parse(pipeline.createdAt) : null;
    return props.researchStartedAt ?? openedRunningAt;
  });
  const elapsedSeconds = useElapsedSeconds(clockStartedAt ?? 0, isRunning);
  // A failed research is tried again under the same id; a read that failed is read again.
  const hasResearchFailed = pipeline.status === "failed";
  // When Try again itself fails, the page says why, in place of the research's reason.
  const tryAgainError = research.error;
  const shownFailure = tryAgainError === null ? failure : failureOf(tryAgainError);

  function handleTryAgain() {
    const request = toPipelineRequest(toPipelineFormValues(pipeline));
    const onSuccess = () => {
      setClockStartedAt(Date.now());
    };
    research.mutate({ pipelineId: pipeline.pipelineId, request }, { onSuccess });
  }

  return (
    <SetupProgressView
      title={`${pipeline.country} · ${pipeline.product}`}
      description={`Customer: ${pipeline.customer}`}
      phase={phase}
      request={pipeline}
      sources={null}
      elapsedSeconds={clockStartedAt === null ? null : elapsedSeconds}
      pipelineId={pipeline.pipelineId}
      research={pipeline.research}
      ruleSet={pipeline.ruleSet}
      failure={shownFailure}
      traceId={research.data?.traceId ?? tryAgainError?.traceId ?? props.traceId}
      review={review}
      drafting={drafting}
      onRetry={hasResearchFailed ? handleTryAgain : onRetry}
      onEditRequest={() => {
        onEditRequest(toPipelineFormValues(pipeline));
      }}
      onSetUpAnother={onSetUpAnother}
      onBackToPipelines={onBack}
    />
  );
}

/** A failed call's code and reason, as the setup card shows a failure. */
function failureOf(error: ApiError): SetupFailure {
  return { code: error.code, reason: error.reason };
}
