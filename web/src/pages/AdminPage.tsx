import { PipelineFormView } from "@/components/admin/PipelineFormView";
import { PipelinesLanding } from "@/components/admin/PipelinesLanding";
import { SetupProgressView } from "@/components/admin/SetupProgressView";
import { usePipelines } from "@/hooks/usePipelines";
import { useRequestForm } from "@/hooks/useRequestForm";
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
  /** The pipeline the draft came from, to research it again; null for a new pipeline. */
  editingPipelineId: string | null;
  onPipelineCreated: (pipelineId: string, traceId: string | null) => void;
  onOpenPipeline: (pipelineId: string) => void;
};

/** The admin's Pipelines page: every pipeline so far, and the form and check for a request. */
export function AdminPage(props: AdminPageProps) {
  const { draft, editingPipelineId, onPipelineCreated, onOpenPipeline } = props;
  const pipelines = usePipelines();
  const setup = useSetupPipeline(onPipelineCreated, editingPipelineId);
  const isEditing = editingPipelineId !== null;
  const form = useRequestForm({
    draft,
    setup,
    onLeaveEdit: isEditing
      ? () => {
          onOpenPipeline(editingPipelineId);
        }
      : null,
  });
  useScrollToTop(form.view);

  // Only an invalid_fields error lists fields: they show on the form, other failures on the check.
  const serverErrors = messagesForFields(setup.error?.invalidFields ?? []);

  if (form.view === "landing") {
    return (
      <PipelinesLanding
        pipelines={pipelines.data?.items ?? null}
        error={pipelines.error}
        onRetry={pipelines.retry}
        onOpenPipeline={onOpenPipeline}
        onNewPipeline={form.startForm}
      />
    );
  }

  // Fields the engine turned down are fixed on the form, so it shows again with them marked.
  const hasFieldErrors = setup.error?.code === "invalid_fields";
  const isFormShown = form.view === "form" || setup.variables === undefined || hasFieldErrors;

  if (isFormShown) {
    return (
      <PipelineFormView
        values={form.formValues}
        serverErrors={serverErrors}
        serverTraceId={setup.error?.traceId ?? null}
        onChange={form.changeForm}
        onSubmit={(values) => {
          form.send(toPipelineRequest(values));
        }}
        onCancel={form.leave}
        isEditing={isEditing}
      />
    );
  }

  return (
    <SetupProgressView
      title={isEditing ? "Edit request" : "New KYC pipeline"}
      description={`${setup.variables.product} · ${setup.variables.customer} · ${setup.variables.country}`}
      phase={setup.phase}
      request={setup.variables}
      sources={setup.variables.sources}
      elapsedSeconds={setup.elapsedSeconds}
      pipelineId={null}
      research={null}
      ruleSet={null}
      review={null}
      drafting={null}
      ruleReview={null}
      failure={setup.failure}
      traceId={setup.error?.traceId ?? null}
      onRetry={form.sendAgain}
      onEditRequest={form.editAgain}
      onSetUpAnother={() => {
        form.startForm(EMPTY_PIPELINE_FORM);
      }}
      onBackToPipelines={form.leave}
    />
  );
}
