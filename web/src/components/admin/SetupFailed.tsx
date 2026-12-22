import { Pencil, RotateCw } from "lucide-react";

import { Callout } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";
import type { ErrorMessage } from "@/lib/errorMessages";

type SetupFailedProps = {
  message: ErrorMessage;
  reason: string | null;
  retryLabel: string;
  /** Null when trying again can't help, or isn't built yet: only Edit request is offered. */
  onRetry: (() => void) | null;
  onEditRequest: () => void;
};

/** The end of a setup that failed: why, in plain words, and the way forward. */
export function SetupFailed(props: SetupFailedProps) {
  const { message, reason, retryLabel, onRetry, onEditRequest } = props;
  const hasReason = reason !== null;
  const canRetry = onRetry !== null;
  const editVariant = canRetry ? "outline" : "default";

  return (
    <>
      <Callout tone="fail" title={message.title}>
        {hasReason && (
          <blockquote className="border-l-2 border-fail/40 pl-3 text-quote text-foreground">
            {reason}
          </blockquote>
        )}
        <p>{message.action}</p>
      </Callout>

      <div className="flex flex-wrap gap-3">
        {onRetry !== null && (
          <Button onClick={onRetry}>
            <RotateCw />
            {retryLabel}
          </Button>
        )}
        <Button variant={editVariant} onClick={onEditRequest}>
          <Pencil />
          Edit request
        </Button>
      </div>
    </>
  );
}
