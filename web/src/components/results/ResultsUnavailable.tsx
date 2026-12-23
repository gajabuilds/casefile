import type { ApiError } from "@/api/client";
import { LoadFailed } from "@/components/LoadFailed";
import { LoadingCard } from "@/components/LoadingCard";
import { resultsErrorMessage } from "@/lib/resultsErrorMessages";

type ResultsUnavailableProps = {
  /** What is loading, for a screen reader, such as "Loading cases". */
  label: string;
  /** Null while it is still loading. */
  error: ApiError | null;
  onRetry: () => void;
};

const LOADING_ROWS = 3;

/** The list of cases, or one case, before its data is in: loading, or why it couldn't load. */
export function ResultsUnavailable({ label, error, onRetry }: ResultsUnavailableProps) {
  if (error === null) {
    return <LoadingCard label={label} rows={LOADING_ROWS} />;
  }

  // Asking again for a case that isn't there gets the same answer, so there's no Retry.
  const isMissing = error.code === "not_found";

  return (
    <LoadFailed
      message={resultsErrorMessage(error.code)}
      traceId={error.traceId}
      onRetry={isMissing ? null : onRetry}
    />
  );
}
