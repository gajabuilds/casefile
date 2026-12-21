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
import { isSetupRunning } from "@/lib/setupSteps";

/** The three views of the Pipelines page: the landing, the form, and a setup in progress. */
type AdminView = "landing" | "form" | "progress";

/** The admin's Pipelines page: start a pipeline, describe it, and watch the engine set it up. */
export function AdminPage() {
  const [view, setView] = useState<AdminView>("landing");
  const [formValues, setFormValues] = useState<PipelineFormValues>(EMPTY_PIPELINE_FORM);
  const setup = useSetupPipeline();
  const elapsedSeconds = useElapsedSeconds(setup.submittedAt, isSetupRunning(setup.phase));
  useScrollToTop(view);

  // Field errors from the engine show on the form; every other failure shows on the progress.
  // Only an invalid_fields error lists fields, so every other leaves the form without errors.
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
      phase={setup.phase}
      request={setup.variables}
      elapsedSeconds={elapsedSeconds}
      pipelineId={setup.pipelineId}
      research={setup.research}
      failure={setup.failure}
      traceId={setup.data?.traceId ?? setup.error?.traceId ?? null}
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
