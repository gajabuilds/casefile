import { ArrowRight } from "lucide-react";
import { type SubmitEvent, useState } from "react";

import { Callout } from "@/components/admin/Callout";
import { PipelineFields } from "@/components/admin/PipelineFields";
import { Reference } from "@/components/admin/Reference";
import { Button } from "@/components/ui/button";
import { errorMessageFor } from "@/lib/errorMessages";
import {
  type PipelineFormErrors,
  type PipelineFormField,
  type PipelineFormValues,
  validatePipelineForm,
} from "@/lib/pipelineForm";

type PipelineFormProps = {
  values: PipelineFormValues;
  serverErrors: PipelineFormErrors;
  serverTraceId: string | null;
  onChange: (values: PipelineFormValues) => void;
  onSubmit: (values: PipelineFormValues) => void;
  onCancel: () => void;
  /** What sending does: set up a new pipeline, or research an edited one again. */
  submitLabel: string;
};

/** The admin's request for a pipeline, checked in the browser the same way the engine checks it. */
export function PipelineForm(props: PipelineFormProps) {
  const { values, serverErrors, serverTraceId, onChange, onSubmit, onCancel, submitLabel } = props;
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);

  const browserErrors = hasTriedSubmit ? validatePipelineForm(values) : {};
  const errors = { ...serverErrors, ...browserErrors };
  const hasServerErrors = Object.keys(serverErrors).length > 0;
  const serverMessage = errorMessageFor("invalid_fields");

  function handleFieldChange(field: PipelineFormField, value: string) {
    onChange({ ...values, [field]: value });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalidFields = Object.keys(validatePipelineForm(values));
    const firstInvalidField = invalidFields[0];

    if (firstInvalidField !== undefined) {
      setHasTriedSubmit(true);
      document.getElementById(firstInvalidField)?.focus();
      return;
    }

    onSubmit(values);
  }

  return (
    <form
      noValidate
      aria-label="New pipeline"
      onSubmit={handleSubmit}
      className="flex flex-col rounded-lg border border-border bg-surface shadow-card"
    >
      <div className="@container flex flex-col gap-6 p-6 sm:p-8">
        {hasServerErrors && (
          <Callout tone="fail" title={serverMessage.title}>
            <p>{serverMessage.action}</p>
            <Reference traceId={serverTraceId} />
          </Callout>
        )}

        <PipelineFields values={values} errors={errors} onFieldChange={handleFieldChange} />
      </div>

      <div className="flex flex-wrap justify-end gap-3 rounded-b-lg border-t border-border bg-subtle px-6 py-4 sm:px-8">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          {submitLabel}
          <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
