import { useState } from "react";

import type { SetupPipelineRequest } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { PipelineFormView } from "@/components/admin/PipelineFormView";
import { PipelinesLanding } from "@/components/admin/PipelinesLanding";
import { SetupProgressView } from "@/components/admin/SetupProgressView";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { useSetupPipeline } from "@/hooks/useSetupPipeline";
import {
  EMPTY_PIPELINE_FORM,
  messagesForFields,
  type PipelineExample,
  type PipelineFormValues,
  toPipelineRequest,
} from "@/lib/pipelineForm";

/** The three views of the Pipelines page: the landing, the form, and a setup in progress. */
type AdminView = "landing" | "form" | "progress";

/** The admin's Pipelines page: start a pipeline, describe it, and watch the engine set it up. */
export function AdminPage() {
  const [view, setView] = useState<AdminView>("landing");
  const [formValues, setFormValues] = useState<PipelineFormValues>(EMPTY_PIPELINE_FORM);
  const setup = useSetupPipeline();
  const elapsedSeconds = useElapsedSeconds(setup.submittedAt, setup.isPending);
  useScrollToTop(view);

  // Field errors from the engine show on the form; every other failure shows on the progress.
  const setupError = setup.error;
  const hasFieldErrors = setupError?.code === "invalid_fields";
  const serverErrors = hasFieldErrors ? messagesForFields(setupError.invalidFields) : {};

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

  function handleSetupError(error: ApiError) {
    if (error.code === "invalid_fields") {
      setView("form");
    }
  }

  function startSetup(request: SetupPipelineRequest) {
    setView("progress");
    setup.mutate(request, { onError: handleSetupError });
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
        onNewPipeline={() => {
          handleStartForm(EMPTY_PIPELINE_FORM);
        }}
        onUseExample={(example: PipelineExample) => {
          handleStartForm(example.values);
        }}
      />
    );
  }

  const isFormShown = view === "form" || setup.variables === undefined;

  if (isFormShown) {
    return (
      <PipelineFormView
        values={formValues}
        serverErrors={serverErrors}
        serverTraceId={setupError?.traceId ?? null}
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
      phase={setup.phase}
      request={setup.variables}
      elapsedSeconds={elapsedSeconds}
      pipelineId={setup.data?.data.pipelineId ?? null}
      error={setupError}
      traceId={setup.data?.traceId ?? setupError?.traceId ?? null}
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
