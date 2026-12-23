import type { ApiError } from "@/api/client";
import { CaseDocuments } from "@/components/customer/CaseDocuments";
import { StartCase } from "@/components/customer/StartCase";
import { LoadFailed } from "@/components/LoadFailed";
import { LoadingCard } from "@/components/LoadingCard";
import { PageHeader } from "@/components/PageHeader";
import { useCase } from "@/hooks/useCase";
import { useCustomerAddress } from "@/hooks/useCustomerAddress";
import { usePipeline } from "@/hooks/usePipeline";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { useStartCase } from "@/hooks/useStartCase";
import { caseErrorMessage, NO_LINK_MESSAGE, NOT_OPEN_MESSAGE } from "@/lib/caseErrorMessages";
import { documentsFor } from "@/lib/customerGuide";

// While the page loads: about as many rows as a customer has documents.
const LOADING_ROWS = 3;

/**
 * The customer's page. The link they were sent names a pipeline, and asks who they are; once they
 * start, the address names their own case, which lists the documents they need.
 */
export function CustomerPage() {
  const address = useCustomerAddress();
  const { caseId, openCase } = address;
  const caseQuery = useCase(caseId);
  // A started case says which pipeline it is on; before that, the link does.
  const pipelineId = caseId === null ? address.pipelineId : (caseQuery.data?.pipelineId ?? null);
  const pipelineQuery = usePipeline(pipelineId);
  const starting = useStartCase(openCase);
  useScrollToTop(caseId ?? "start");

  if (caseId === null && pipelineId === null) {
    return <LoadFailed message={NO_LINK_MESSAGE} traceId={null} onRetry={null} />;
  }

  if (caseQuery.error !== null) {
    return <CustomerLoadFailed error={caseQuery.error} onRetry={() => void caseQuery.refetch()} />;
  }

  if (pipelineQuery.error !== null) {
    const { error, refetch } = pipelineQuery;
    return <CustomerLoadFailed error={error} onRetry={() => void refetch()} />;
  }

  const pipeline = pipelineQuery.data;
  const customerCase = caseQuery.data;
  const isLoading = pipeline === undefined || (caseId !== null && customerCase === undefined);

  if (isLoading) {
    return <LoadingCard label="Loading your documents" rows={LOADING_ROWS} />;
  }

  const ruleSet = pipeline.status === "approved" ? pipeline.ruleSet : null;

  if (ruleSet === null) {
    return <LoadFailed message={NOT_OPEN_MESSAGE} traceId={null} onRetry={null} />;
  }

  const failure = starting.error === null ? null : caseErrorMessage(starting.error.code);

  function handleStart(customerGroups: string[]) {
    if (pipelineId !== null) {
      starting.mutate({ pipelineId, customerGroups });
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={pipeline.product} description={pipeline.country} />

      {customerCase === undefined ? (
        <StartCase
          ruleSet={ruleSet}
          isStarting={starting.isPending}
          failure={failure}
          onStart={handleStart}
        />
      ) : (
        <CaseDocuments
          caseId={customerCase.caseId}
          documents={documentsFor(ruleSet, customerCase.customerGroups)}
        />
      )}
    </div>
  );
}

type CustomerLoadFailedProps = {
  error: ApiError;
  onRetry: () => void;
};

/** Why the page couldn't load, in the customer's words. A link to nothing has no Retry. */
function CustomerLoadFailed({ error, onRetry }: CustomerLoadFailedProps) {
  const isMissing = error.code === "not_found";

  return (
    <LoadFailed
      message={caseErrorMessage(error.code)}
      traceId={error.traceId}
      onRetry={isMissing ? null : onRetry}
    />
  );
}
