import type { CaseFact } from "@/api/checker";
import { ShortText } from "@/components/ShortText";
import { formatEvidence, formatFactValue } from "@/lib/formatFact";
import { formatDocumentName } from "@/lib/formatRules";

type DocumentFactsProps = {
  /** The document's name in words, such as "Iqama". */
  name: string;
  /** What the AI read on it: null until it is read, and empty when the checks need nothing. */
  facts: CaseFact[] | null;
};

/** What was read on one document, folded to one line: each fact, its page and its exact words. */
export function DocumentFacts({ name, facts }: DocumentFactsProps) {
  const hasFacts = facts !== null && facts.length > 0;

  if (!hasFacts) {
    return null;
  }

  const missing = facts.filter((fact) => fact.status === "not_found").length;
  const missingNote = missing === 0 ? "" : ` · ${String(missing)} not found`;

  return (
    <details>
      <summary className="w-fit cursor-pointer text-small text-primary hover:underline">
        What we read
        <span className="sr-only"> on your {name}</span>
        {missingNote}
      </summary>
      <dl className="mt-2 flex flex-col gap-3 border-l-2 border-border pl-3">
        {facts.map((fact) => (
          <FactItem key={fact.name} fact={fact} />
        ))}
      </dl>
    </details>
  );
}

function FactItem({ fact }: { fact: CaseFact }) {
  const evidence = formatEvidence(fact);
  const isFound = fact.status !== "not_found";
  const valueColor = isFound ? "text-foreground" : "text-fix";

  return (
    <div>
      <dt className="text-small text-muted">{formatDocumentName(fact.name)}</dt>
      <dd className="flex flex-col gap-1">
        <ShortText text={formatFactValue(fact)} className={`text-control ${valueColor}`} />
        {evidence !== null && <ShortText text={evidence} className="text-small text-faint" />}
      </dd>
    </div>
  );
}
