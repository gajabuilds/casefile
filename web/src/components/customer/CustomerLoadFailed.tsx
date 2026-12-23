import type { ApiError } from "@/api/client";
import { LoadFailed } from "@/components/LoadFailed";
import { caseErrorMessage } from "@/lib/caseErrorMessages";

type CustomerLoadFailedProps = {
  error: ApiError;
  onRetry: () => void;
};

/** Why a customer's page couldn't load, in their words. A link to nothing has no Retry. */
export function CustomerLoadFailed({ error, onRetry }: CustomerLoadFailedProps) {
  const isMissing = error.code === "not_found";

  return (
    <LoadFailed
      message={caseErrorMessage(error.code)}
      traceId={error.traceId}
      onRetry={isMissing ? null : onRetry}
    />
  );
}
