import type { CaseItem } from "@/api/checker";
import { CaseStatus } from "@/components/results/CaseStatus";
import { RowLink } from "@/components/RowLink";
import { caseHref } from "@/lib/caseAddress";
import { formatCustomerGroups } from "@/lib/formatCase";

type CaseListProps = {
  cases: CaseItem[];
  onOpenCase: (caseId: string) => void;
};

/** Every case, newest first: what it is for, who the customer is, and where it stands. */
export function CaseList({ cases, onOpenCase }: CaseListProps) {
  return (
    <ul
      aria-label="Cases"
      className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface shadow-card"
    >
      {cases.map((item) => (
        <RowLink
          key={item.caseId}
          href={caseHref(item.caseId)}
          onOpen={() => {
            onOpenCase(item.caseId);
          }}
          title={caseTitle(item)}
          status={<CaseStatus status={item.status} />}
          createdAt={item.createdAt}
        />
      ))}
    </ul>
  );
}

/** "Investment account · Foreign residents · Saudi Arabia". */
function caseTitle(item: CaseItem): string {
  const groups = formatCustomerGroups(item.customerGroups);
  const parts = [item.product, groups, item.country];

  return parts.filter((part) => part !== null).join(" · ");
}
