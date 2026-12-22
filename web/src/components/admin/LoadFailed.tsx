import { RotateCw } from "lucide-react";

import { Callout } from "@/components/admin/Callout";
import { Reference } from "@/components/admin/Reference";
import { Button } from "@/components/ui/button";
import type { ErrorMessage } from "@/lib/errorMessages";

type LoadFailedProps = {
  message: ErrorMessage;
  traceId: string | null;
  /** Null when asking again would get the same answer, such as for a pipeline that isn't there. */
  onRetry: (() => void) | null;
};

/** What a page shows in place of data it couldn't load: why, in plain words, and Retry. */
export function LoadFailed({ message, traceId, onRetry }: LoadFailedProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-card sm:px-8">
      <Callout tone="fail" title={message.title}>
        <p>{message.action}</p>
      </Callout>

      {onRetry !== null && (
        <Button className="w-fit" onClick={onRetry}>
          <RotateCw />
          Retry
        </Button>
      )}

      <Reference traceId={traceId} />
    </section>
  );
}
