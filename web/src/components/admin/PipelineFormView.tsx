import { BackLink } from "@/components/admin/BackLink";
import { PageHeader } from "@/components/admin/PageHeader";
import { PipelineForm } from "@/components/admin/PipelineForm";
import { SetupSteps } from "@/components/admin/SetupSteps";
import type { PipelineFormErrors, PipelineFormValues } from "@/lib/pipelineForm";
import { setupSteps } from "@/lib/setupSteps";

type PipelineFormViewProps = {
  values: PipelineFormValues;
  serverErrors: PipelineFormErrors;
  serverTraceId: string | null;
  onChange: (values: PipelineFormValues) => void;
  onSubmit: (values: PipelineFormValues) => void;
  onCancel: () => void;
};

/** The new pipeline form, beside the path it starts, so the admin knows what happens next. */
export function PipelineFormView(props: PipelineFormViewProps) {
  const steps = setupSteps("ready");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <BackLink label="Pipelines" onSelect={props.onCancel} />
        <PageHeader
          title="New KYC pipeline"
          description="Describe one KYC process. Casefile checks it's about KYC, then finds the official pages its checks will cite."
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_var(--container-xs)]">
        <PipelineForm {...props} />

        <aside
          aria-labelledby="what-happens-next"
          className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6 shadow-card"
        >
          <div className="flex flex-col gap-1">
            <h2 id="what-happens-next" className="text-heading">
              What happens next
            </h2>
            <p className="text-control text-muted">
              Casefile runs the first two steps when you set the pipeline up. They take up to a
              minute.
            </p>
          </div>
          <SetupSteps steps={steps} />
        </aside>
      </div>
    </div>
  );
}
