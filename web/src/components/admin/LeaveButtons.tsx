import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

type LeaveButtonsProps = {
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/** The two ways on from a pipeline that waits on nothing more: set up another, or the list. */
export function LeaveButtons({ onSetUpAnother, onBackToPipelines }: LeaveButtonsProps) {
  return (
    <>
      <Button variant="outline" onClick={onSetUpAnother}>
        <Plus />
        Set up another pipeline
      </Button>
      <Button variant="ghost" onClick={onBackToPipelines}>
        Back to pipelines
      </Button>
    </>
  );
}
