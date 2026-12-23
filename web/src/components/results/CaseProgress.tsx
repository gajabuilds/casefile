import type { CaseDecision, FetchCaseResponse } from "@/api/checker";
import { Callout } from "@/components/Callout";
import { ShortText } from "@/components/ShortText";
import { formatDate } from "@/lib/formatPipeline";

type CaseProgressProps = {
  status: FetchCaseResponse["status"];
  /** What the admin decided, or null until they do. */
  decision: CaseDecision | null;
};

/** What the admin reads above the findings: who the case waits for, or how it was decided. */
export function CaseProgress({ status, decision }: CaseProgressProps) {
  switch (status) {
    case "collecting":
      return (
        <Callout tone="info" title="Waiting for the customer">
          <p>They haven&apos;t submitted their documents yet.</p>
        </Callout>
      );
    case "checking":
      return (
        <Callout tone="info" title="Checking the documents…">
          <p>This usually takes under a minute.</p>
        </Callout>
      );
    case "needs_fix":
      return (
        <Callout tone="fix" title="Waiting for the customer to fix something">
          <p>You decide once they submit again.</p>
        </Callout>
      );
    case "in_review":
      return null;
    case "approved":
    case "rejected":
      return decision === null ? null : <Decided decision={decision} />;
  }
}

function Decided({ decision }: { decision: CaseDecision }) {
  const isApproved = decision.outcome === "approved";
  const verb = isApproved ? "Approved" : "Rejected";

  return (
    <Callout
      tone={isApproved ? "pass" : "info"}
      title={`${verb} on ${formatDate(decision.decidedAt)}`}
    >
      <ShortText text={decision.reason} className="text-control text-muted" />
    </Callout>
  );
}
