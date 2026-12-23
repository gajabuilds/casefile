import { Callout } from "@/components/Callout";
import { DocumentToUpload } from "@/components/DocumentToUpload";
import type { GuideDocument } from "@/lib/customerGuide";
import { plural } from "@/lib/formatResearch";

type CaseDocumentsProps = {
  caseId: string;
  documents: GuideDocument[];
};

/** A started case: the documents this customer needs, and what each must be or show. */
export function CaseDocuments({ caseId, documents }: CaseDocumentsProps) {
  return (
    <div className="flex flex-col gap-6">
      <Callout tone="info" title="Get these documents ready">
        <p>You can&apos;t upload them here yet. Save this page&apos;s link to come back to it.</p>
      </Callout>

      <section
        aria-labelledby="your-documents"
        className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="your-documents" className="text-title">
            Your documents
          </h2>
          <p className="text-small text-muted">{plural(documents.length, "document")}</p>
        </div>

        <ol aria-labelledby="your-documents" className="flex flex-col">
          {documents.map((document) => (
            <DocumentToUpload key={document.name} document={document} />
          ))}
        </ol>
      </section>

      <p className="text-caption font-normal text-faint">
        Case id <code className="font-mono break-all select-all">{caseId}</code>
      </p>
    </div>
  );
}
