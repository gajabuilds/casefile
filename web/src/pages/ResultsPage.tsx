import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { CaseProgress } from "@/components/results/CaseProgress";
import { CaseStatus } from "@/components/results/CaseStatus";
import { DecisionForm } from "@/components/results/DecisionForm";
import { FindingGroups } from "@/components/results/FindingGroups";
import { ResultsUnavailable } from "@/components/results/ResultsUnavailable";
import { useCase } from "@/hooks/useCase";
import { useDecideCase } from "@/hooks/useDecideCase";
import { useFindings } from "@/hooks/useFindings";
import { usePipeline } from "@/hooks/usePipeline";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { formatCustomerGroups } from "@/lib/formatCase";

type ResultsPageProps = {
  caseId: string;
  onBack: () => void;
};

/** One case for the admin: what the checks found, the evidence, and the decision. */
export function ResultsPage({ caseId, onBack }: ResultsPageProps) {
  useScrollToTop(caseId);

  return (
    <div className="flex flex-col gap-8">
      <BackLink label="Cases" onSelect={onBack} />
      <Results caseId={caseId} />
      <p className="text-caption font-normal text-faint">
        Case id <code className="font-mono break-all select-all">{caseId}</code>
      </p>
    </div>
  );
}

function Results({ caseId }: { caseId: string }) {
  const caseQuery = useCase(caseId);
  const pipelineQuery = usePipeline(caseQuery.data?.pipelineId ?? null);
  const findingsQuery = useFindings(caseId, caseQuery.data?.status);
  const decision = useDecideCase(caseId);
  const queries = [caseQuery, pipelineQuery, findingsQuery];
  const failedQuery = queries.find((query) => query.isLoadingError);
  const customerCase = caseQuery.data;
  const pipeline = pipelineQuery.data;
  const results = findingsQuery.data;
  const isLoaded = customerCase !== undefined && pipeline !== undefined && results !== undefined;

  if (!isLoaded) {
    return (
      <ResultsUnavailable
        label="Loading the case"
        error={failedQuery?.error ?? null}
        onRetry={() => {
          void failedQuery?.refetch();
        }}
      />
    );
  }

  const { status } = customerCase;
  const groups = formatCustomerGroups(customerCase.customerGroups);

  return (
    <>
      <div className="flex flex-col gap-3">
        <PageHeader
          title={`${pipeline.country} · ${pipeline.product}`}
          description={`Customer: ${groups ?? pipeline.customer}`}
        />
        <CaseStatus status={status} />
      </div>

      <CaseProgress status={status} decision={results.decision} />
      {results.items.length > 0 && <FindingGroups findings={results.items} />}
      {status === "in_review" && <DecisionForm decision={decision} />}
    </>
  );
}
