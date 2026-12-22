import { useState } from "react";

import type { SetupPipelineRequest } from "@/api/builder";
import { PipelineFormView } from "@/components/admin/PipelineFormView";
import { PipelinesLanding } from "@/components/admin/PipelinesLanding";
import { SetupProgressView } from "@/components/admin/SetupProgressView";
import { usePipelines } from "@/hooks/usePipelines";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { useSetupPipeline } from "@/hooks/useSetupPipeline";
import {
  EMPTY_PIPELINE_FORM,
  messagesForFields,
  type PipelineFormValues,
  toPipelineRequest,
} from "@/lib/pipelineForm";

type AdminPageProps = {
  /** A request to open the form with, such as one sent back to edit; null opens the list. */
  draft: PipelineFormValues | null;
  onPipelineCreated: (pipelineId: string, traceId: string | null) => void;
  onOpenPipeline: (pipelineId: string) => void;
};

/** The three views of the Pipelines page: the list, the form, and the check of a new request. */
type AdminView = "landing" | "form" | "progress";

/** The admin's Pipelines page: every pipeline so far, and the form and check for a new one. */
export function AdminPage({ draft, onPipelineCreated, onOpenPipeline }: AdminPageProps) {
  const [view, setView] = useState<AdminView>(draft === null ? "landing" : "form");
  const [formValues, setFormValues] = useState<PipelineFormValues>(draft ?? EMPTY_PIPELINE_FORM);
  const pipelines = usePipelines();
  const setup = useSetupPipeline(onPipelineCreated);
  useScrollToTop(view);

  // Only an invalid_fields error lists fields: they show on the form, other failures on the check.
  const serverErrors = messagesForFields(setup.error?.invalidFields ?? []);

  function handleStartForm(values: PipelineFormValues) {
    setup.reset();
    setFormValues(values);
    setView("form");
  }

  function handleFormChange(values: PipelineFormValues) {
    setFormValues(values);

    if (setup.isError) {
      setup.reset();
    }
  }

  function startSetup(request: SetupPipelineRequest) {
    setView("progress");
    setup.mutate(request);
  }

  function handleRetry() {
    if (setup.variables !== undefined) {
      startSetup(setup.variables);
    }
  }

  function handleBackToLanding() {
    setup.reset();
    setView("landing");
  }

  if (view === "landing") {
    return (
      <PipelinesLanding
        pipelines={pipelines.data?.items ?? null}
        error={pipelines.error}
        onRetry={pipelines.retry}
        onOpenPipeline={onOpenPipeline}
        onNewPipeline={handleStartForm}
      />
    );
  }

  // Fields the engine turned down are fixed on the form, so it shows again with them marked.
  const hasFieldErrors = setup.error?.code === "invalid_fields";
  const isFormShown = view === "form" || setup.variables === undefined || hasFieldErrors;

  if (isFormShown) {
    return (
      <PipelineFormView
        values={formValues}
        serverErrors={serverErrors}
        serverTraceId={setup.error?.traceId ?? null}
        onChange={handleFormChange}
        onSubmit={(values) => {
          startSetup(toPipelineRequest(values));
        }}
        onCancel={handleBackToLanding}
      />
    );
  }

  return (
    <SetupProgressView
      title="New KYC pipeline"
      phase={setup.phase}
      request={setup.variables}
      sources={setup.variables.sources}
      elapsedSeconds={setup.elapsedSeconds}
      pipelineId={null}
      research={null}
      failure={setup.failure}
      traceId={setup.error?.traceId ?? null}
      onRetry={handleRetry}
      onEditRequest={() => {
        setView("form");
      }}
      onSetUpAnother={() => {
        handleStartForm(EMPTY_PIPELINE_FORM);
      }}
      onBackToPipelines={handleBackToLanding}
    />
  );
}
