import { Plus } from "lucide-react";

import { HowItWorks } from "@/components/admin/HowItWorks";
import { PipelineExamples } from "@/components/admin/PipelineExamples";
import { LogoMark } from "@/components/LogoMark";
import { Button } from "@/components/ui/button";
import { EMPTY_PIPELINE_FORM, type PipelineFormValues } from "@/lib/pipelineForm";

type FirstPipelineProps = {
  onNewPipeline: (values: PipelineFormValues) => void;
};

/** The welcome card before any pipeline exists: what a pipeline is, and how to start one. */
export function FirstPipeline({ onNewPipeline }: FirstPipelineProps) {
  return (
    <section
      aria-labelledby="first-pipeline"
      className="flex flex-col items-center gap-8 rounded-lg border border-border bg-surface px-6 pt-12 pb-8 text-center shadow-card sm:px-8"
    >
      <div className="flex max-w-xl flex-col items-center gap-4">
        <LogoMark className="size-15" />
        <h2 id="first-pipeline" className="text-title">
          Set up your first KYC process
        </h2>
        <p className="text-pretty text-muted">
          Describe who you onboard, where and for which product. Casefile finds the regulator's own
          pages and drafts checks from them, for you to approve.
        </p>
        <Button
          size="lg"
          className="shadow-button"
          onClick={() => {
            onNewPipeline(EMPTY_PIPELINE_FORM);
          }}
        >
          <Plus />
          New pipeline
        </Button>
      </div>

      <HowItWorks />

      <div className="flex flex-wrap items-center justify-center gap-3">
        <PipelineExamples onUseExample={onNewPipeline} />
      </div>
    </section>
  );
}
