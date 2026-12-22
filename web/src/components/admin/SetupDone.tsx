import { Pencil, Plus } from "lucide-react";

import { Callout } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";

type SetupDoneProps = {
  pipelineId: string;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/** The end of a setup that worked: the new pipeline's id and what comes next. */
export function SetupDone(props: SetupDoneProps) {
  const { pipelineId, onEditRequest, onSetUpAnother, onBackToPipelines } = props;

  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="text-caption text-faint">Pipeline id</span>
        <code className="w-fit max-w-full rounded-sm border border-border bg-subtle px-3 py-2 font-mono text-quote break-all select-all">
          {pipelineId}
        </code>
      </div>

      <Callout tone="pass" title="Next: review the sources">
        <p>
          The KYC areas and official pages research found are below. Keeping, removing or adding
          pages isn&apos;t built yet, so the pipeline waits at step 3 for now.
        </p>
        <p>
          If the request asked for the wrong thing, edit it, and this pipeline is researched again.
        </p>
      </Callout>

      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={onEditRequest}>
          <Pencil />
          Edit request
        </Button>
        <Button variant="outline" onClick={onSetUpAnother}>
          <Plus />
          Set up another pipeline
        </Button>
        <Button variant="ghost" onClick={onBackToPipelines}>
          Back to pipelines
        </Button>
      </div>
    </>
  );
}
