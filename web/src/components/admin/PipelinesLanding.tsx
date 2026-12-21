import { Plus, ShieldCheck } from "lucide-react";

import { HowItWorks } from "@/components/admin/HowItWorks";
import { PageHeader } from "@/components/admin/PageHeader";
import { LogoMark } from "@/components/LogoMark";
import { Button } from "@/components/ui/button";
import { PIPELINE_EXAMPLES, type PipelineExample } from "@/lib/pipelineForm";

type PipelinesLandingProps = {
  onNewPipeline: () => void;
  onUseExample: (example: PipelineExample) => void;
};

/** The Pipelines page before any pipeline exists: what a pipeline is, and how to start one. */
export function PipelinesLanding({ onNewPipeline, onUseExample }: PipelinesLandingProps) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="KYC pipelines"
        description="Each pipeline turns one KYC process into checks that cite the regulation behind them. Nothing runs on a customer until you approve it."
      />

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
            Describe who you onboard, where and for which product. Casefile finds the regulator's
            own pages and drafts checks from them, for you to approve.
          </p>
          <Button size="lg" className="shadow-button" onClick={onNewPipeline}>
            <Plus />
            New pipeline
          </Button>
        </div>

        <HowItWorks />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="text-small text-faint">Or start from an example</span>
          {PIPELINE_EXAMPLES.map((example) => (
            <Button
              key={example.id}
              variant="outline"
              onClick={() => {
                onUseExample(example);
              }}
            >
              <span className="font-mono text-caption text-faint">{example.countryCode}</span>
              {example.label}
            </Button>
          ))}
        </div>
      </section>

      <p className="flex items-center gap-2 text-small text-faint">
        <ShieldCheck aria-hidden className="shrink-0" />
        Every check cites the page and quote it came from. A person approves every pipeline and
        every case.
      </p>
    </div>
  );
}
