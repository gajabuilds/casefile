import type { RuleSet } from "@/api/builder";
import { ShortText } from "@/components/admin/ShortText";
import { customerGuide, type GuideDocument } from "@/lib/customerGuide";
import { plural } from "@/lib/formatResearch";

type CustomerGuideProps = {
  ruleSet: RuleSet;
};

/**
 * What the customer uploads, as the admin checks it before approving: the documents each kind of
 * customer is asked for, and what each must be or show. Nothing is said when no rule was drafted.
 */
export function CustomerGuide({ ruleSet }: CustomerGuideProps) {
  const groups = customerGuide(ruleSet);
  const isEmpty = groups.length === 0;

  if (isEmpty) {
    return null;
  }

  return (
    <section aria-labelledby="customer-guide" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="customer-guide" className="text-title">
          What the customer uploads
        </h2>
        <p className="text-small text-muted">{plural(ruleSet.documents.length, "document")}</p>
      </div>

      <ol aria-label="Documents by customer" className="flex flex-col gap-4">
        {groups.map((group) => (
          <li
            key={group.customers}
            className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
          >
            <h3 className="text-heading">{group.customers}</h3>
            <ol aria-label={`Documents for ${group.customers}`} className="flex flex-col">
              {group.documents.map((document) => (
                <DocumentToUpload key={document.name} document={document} />
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </section>
  );
}

type DocumentToUploadProps = {
  document: GuideDocument;
};

/** One document: its name, what it is, and a line for each thing it must be or show. */
function DocumentToUpload({ document }: DocumentToUploadProps) {
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <p className="text-body font-semibold text-foreground">{document.name}</p>
      <p className="text-small text-muted">{document.description}</p>
      {document.asks.map((ask) => (
        <ShortText key={ask} text={ask} className="text-small text-foreground" />
      ))}
    </li>
  );
}
