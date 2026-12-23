import { CustomerLoadFailed } from "@/components/customer/CustomerLoadFailed";
import { StartCase } from "@/components/customer/StartCase";
import { LoadFailed } from "@/components/LoadFailed";
import { LoadingCard } from "@/components/LoadingCard";
import { PageHeader } from "@/components/PageHeader";
import { usePipeline } from "@/hooks/usePipeline";
import { useStartCase } from "@/hooks/useStartCase";
import { caseErrorMessage, NO_LINK_MESSAGE, NOT_OPEN_MESSAGE } from "@/lib/caseErrorMessages";

type CustomerPageProps = {
  /** The pipeline the customer's link names, or null when the address names none. */
  pipelineId: string | null;
  onStarted: (caseId: string) => void;
};

// While the page loads: about as many rows as there are kinds of customer.
const LOADING_ROWS = 3;

/** Where the link a customer was sent opens: it asks who they are, and starts their case. */
export function CustomerPage({ pipelineId, onStarted }: CustomerPageProps) {
  const pipelineQuery = usePipeline(pipelineId);
  const starting = useStartCase(onStarted);
  const pipeline = pipelineQuery.data;

  if (pipelineId === null) {
    return <LoadFailed message={NO_LINK_MESSAGE} traceId={null} onRetry={null} />;
  }

  if (pipelineQuery.error !== null) {
    const { error, refetch } = pipelineQuery;
    return <CustomerLoadFailed error={error} onRetry={() => void refetch()} />;
  }

  if (pipeline === undefined) {
    return <LoadingCard label="Loading" rows={LOADING_ROWS} />;
  }

  const ruleSet = pipeline.status === "approved" ? pipeline.ruleSet : null;

  if (ruleSet === null) {
    return <LoadFailed message={NOT_OPEN_MESSAGE} traceId={null} onRetry={null} />;
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={pipeline.product} description={pipeline.country} />

      <StartCase
        ruleSet={ruleSet}
        isStarting={starting.isPending}
        failure={starting.error === null ? null : caseErrorMessage(starting.error.code)}
        onStart={(customerGroups) => {
          starting.mutate({ pipelineId, customerGroups });
        }}
      />
    </div>
  );
}
