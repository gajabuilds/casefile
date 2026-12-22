import { Button } from "@/components/ui/button";
import { PIPELINE_EXAMPLES, type PipelineFormValues } from "@/lib/pipelineForm";

type PipelineExamplesProps = {
  onUseExample: (values: PipelineFormValues) => void;
};

/** A short label, then a button for each worked example. The parent lays them out in a row. */
export function PipelineExamples({ onUseExample }: PipelineExamplesProps) {
  return (
    <>
      <span className="text-small text-faint">Or start from an example</span>
      {PIPELINE_EXAMPLES.map((example) => (
        <Button
          key={example.id}
          variant="outline"
          onClick={() => {
            onUseExample(example.values);
          }}
        >
          <span className="font-mono text-caption text-faint">{example.countryCode}</span>
          {example.label}
        </Button>
      ))}
    </>
  );
}
