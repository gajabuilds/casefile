import {
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleQuestionMark,
  CircleX,
  type LucideIcon,
} from "lucide-react";

import type { FindingItem } from "@/api/checker";
import { StatusPill, type StatusTone } from "@/components/StatusPill";
import { formatFindingStatus } from "@/lib/formatCase";
import { formatDocumentName } from "@/lib/formatRules";

type Status = FindingItem["status"];
type Evidence = FindingItem["evidence"][number];

type FindingRowProps = {
  finding: FindingItem;
};

const STATUS_ICONS: Record<Status, LucideIcon> = {
  pass: CircleCheck,
  fix: CircleAlert,
  fail: CircleX,
  review: CircleQuestionMark,
};

/**
 * What one check found, in one sentence. A click on it opens the evidence: each document it read,
 * the page, and the exact words there.
 */
export function FindingRow({ finding }: FindingRowProps) {
  const { status, message, evidence } = finding;
  // A finding's status is named after its colour.
  const tone: StatusTone = status;

  return (
    <li className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
            <span className="text-body text-foreground">{message}</span>
            <StatusPill tone={tone} icon={STATUS_ICONS[status]}>
              {formatFindingStatus(status)}
            </StatusPill>
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 text-faint transition group-open:rotate-180"
          />
        </summary>

        <ul aria-label="Evidence" className="mt-3 grid gap-3 sm:grid-cols-2">
          {evidence.map((item) => (
            <EvidenceItem key={item.documentId} evidence={item} />
          ))}
        </ul>
      </details>
    </li>
  );
}

function EvidenceItem({ evidence }: { evidence: Evidence }) {
  const page = evidence.page === null ? "" : ` · page ${String(evidence.page)}`;

  return (
    <li className="flex flex-col gap-1 border-l-2 border-primary pl-3">
      <span className="text-small text-muted">
        {formatDocumentName(evidence.document)}
        {page}
      </span>
      {evidence.quote !== null && (
        <blockquote className="text-small text-foreground">“{evidence.quote}”</blockquote>
      )}
    </li>
  );
}
