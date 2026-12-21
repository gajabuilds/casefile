import { FormField } from "@/components/admin/FormField";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PipelineFormErrors, PipelineFormField, PipelineFormValues } from "@/lib/pipelineForm";

type PipelineFieldsProps = {
  values: PipelineFormValues;
  errors: PipelineFormErrors;
  onFieldChange: (field: PipelineFormField, value: string) => void;
};

const SHORT_FIELDS = [
  { field: "country", label: "Country", hint: "Where you onboard.", placeholder: "Saudi Arabia" },
  { field: "customer", label: "Customer", hint: "Who you onboard.", placeholder: "Individual" },
  { field: "product", label: "Product", hint: "What they sign up for.", placeholder: "Remittance" },
] as const;

/** The five fields of a pipeline request, each with its hint or its error. */
export function PipelineFields({ values, errors, onFieldChange }: PipelineFieldsProps) {
  return (
    <>
      <div className="grid gap-6 @xl:grid-cols-3">
        {SHORT_FIELDS.map(({ field, label, hint, placeholder }) => (
          <FormField key={field} id={field} label={label} hint={hint} error={errors[field]}>
            {(control) => (
              <Input
                {...control}
                value={values[field]}
                placeholder={placeholder}
                onChange={(event) => {
                  onFieldChange(field, event.target.value);
                }}
              />
            )}
          </FormField>
        ))}
      </div>

      <FormField
        id="instruction"
        label="What do you need checked?"
        hint="In your own words: the documents, the checks, anything to leave out."
        error={errors.instruction}
      >
        {(control) => (
          <Textarea
            {...control}
            value={values.instruction}
            placeholder="Onboard resident investors. We need identity, address and source of funds checks."
            className="min-h-24"
            onChange={(event) => {
              onFieldChange("instruction", event.target.value);
            }}
          />
        )}
      </FormField>

      <FormField
        id="sources"
        label="Sources"
        isOptional
        hint="Official pages you already trust, one https link per line. Casefile searches for the rest."
        error={errors.sources}
      >
        {(control) => (
          <Textarea
            {...control}
            value={values.sources}
            placeholder="https://www.example.gov/kyc-rules"
            className="min-h-20 font-mono"
            onChange={(event) => {
              onFieldChange("sources", event.target.value);
            }}
          />
        )}
      </FormField>
    </>
  );
}
