import { CaseDocuments } from "@/components/customer/CaseDocuments";
import { CustomerLoadFailed } from "@/components/customer/CustomerLoadFailed";
import { LoadingCard } from "@/components/LoadingCard";
import { PageHeader } from "@/components/PageHeader";
import { useCase } from "@/hooks/useCase";
import { usePipeline } from "@/hooks/usePipeline";
import { useStartChecks } from "@/hooks/useStartChecks";
import { useUploadDocuments } from "@/hooks/useUploadDocuments";
import { documentsFor } from "@/lib/customerGuide";

type CasePageProps = {
  caseId: string;
};

// While the page loads: about as many rows as a customer has documents.
const LOADING_ROWS = 3;

/** One customer's case: the documents they need, their uploads, and what was read on each. */
export function CasePage({ caseId }: CasePageProps) {
  const caseQuery = useCase(caseId);
  // The case says which pipeline it is on, and the pipeline has the documents.
  const pipelineQuery = usePipeline(caseQuery.data?.pipelineId ?? null);
  const uploads = useUploadDocuments(caseId);
  const submission = useStartChecks(caseId);
  const customerCase = caseQuery.data;
  const pipeline = pipelineQuery.data;
  const failedQuery = [caseQuery, pipelineQuery].find((query) => query.isLoadingError);

  if (failedQuery?.error) {
    const { error, refetch } = failedQuery;
    return <CustomerLoadFailed error={error} onRetry={() => void refetch()} />;
  }

  if (customerCase === undefined || !pipeline?.ruleSet) {
    return <LoadingCard label="Loading your documents" rows={LOADING_ROWS} />;
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={pipeline.product} description={pipeline.country} />

      <CaseDocuments
        documents={documentsFor(pipeline.ruleSet, customerCase.customerGroups)}
        customerCase={customerCase}
        states={uploads.states}
        onUpload={uploads.upload}
        submission={submission}
      />

      <p className="text-caption font-normal text-faint">
        Case id <code className="font-mono break-all select-all">{caseId}</code>
      </p>
    </div>
  );
}
