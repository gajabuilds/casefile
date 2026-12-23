import { PageHeader } from "@/components/PageHeader";
import { CaseList } from "@/components/results/CaseList";
import { ResultsUnavailable } from "@/components/results/ResultsUnavailable";
import { useCases } from "@/hooks/useCases";
import { useScrollToTop } from "@/hooks/useScrollToTop";

type CasesPageProps = {
  onOpenCase: (caseId: string) => void;
};

/** The admin's Cases page: every customer's case, and which ones wait for a decision. */
export function CasesPage({ onOpenCase }: CasesPageProps) {
  const cases = useCases();
  useScrollToTop("cases");

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Cases"
        description="Casefile checks each customer's documents. You make the decision."
      />
      <CasesContent cases={cases} onOpenCase={onOpenCase} />
    </div>
  );
}

function CasesContent({
  cases,
  onOpenCase,
}: CasesPageProps & { cases: ReturnType<typeof useCases> }) {
  const items = cases.data?.items;

  if (items === undefined) {
    return <ResultsUnavailable label="Loading cases" error={cases.error} onRetry={cases.retry} />;
  }

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-surface p-6 text-muted shadow-card">
        No cases yet. Send a customer the link on an approved pipeline&apos;s page.
      </p>
    );
  }

  return <CaseList cases={items} onOpenCase={onOpenCase} />;
}
