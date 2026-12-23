import type { CaseDocument } from "@/api/checker";
import { Callout } from "@/components/Callout";
import { DocumentUpload } from "@/components/customer/DocumentUpload";
import { DocumentToUpload } from "@/components/DocumentToUpload";
import type { GuideDocument } from "@/lib/customerGuide";
import { NOT_UPLOADING, UPLOAD_LIMITS, type UploadState } from "@/lib/uploads";

type CaseDocumentsProps = {
  /** The documents this customer needs. */
  documents: GuideDocument[];
  /** What they uploaded so far: the newest file for each. */
  uploaded: CaseDocument[];
  /** Where each document's upload stands, by its type. */
  states: Record<string, UploadState>;
  onUpload: (type: string, file: File) => void;
};

/** The documents a customer needs, each with what it must be or show, and its upload. */
export function CaseDocuments({ documents, uploaded, states, onUpload }: CaseDocumentsProps) {
  // A file counts once the check confirms it: a wrong or blurry one still has to be replaced.
  const confirmed = uploaded.filter((file) => file.status === "confirmed");
  const isComplete = confirmed.length === documents.length;

  return (
    <div className="flex flex-col gap-6">
      {isComplete ? (
        <Callout tone="pass" title="We have all your documents">
          <p>There&apos;s nothing more to do for now. You can still replace one.</p>
        </Callout>
      ) : (
        <Callout tone="info" title="Upload each document below">
          <p>{UPLOAD_LIMITS} Save this page&apos;s link to come back later.</p>
        </Callout>
      )}

      <section
        aria-labelledby="your-documents"
        className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="your-documents" className="text-title">
            Your documents
          </h2>
          <p aria-live="polite" className="text-small text-muted">
            {confirmed.length} of {documents.length} confirmed
          </p>
        </div>

        <ol aria-labelledby="your-documents" className="flex flex-col">
          {documents.map((document) => (
            <DocumentToUpload key={document.type} document={document}>
              <DocumentUpload
                name={document.name}
                uploaded={uploaded.find((file) => file.type === document.type) ?? null}
                state={states[document.type] ?? NOT_UPLOADING}
                onUpload={(file) => {
                  onUpload(document.type, file);
                }}
              />
            </DocumentToUpload>
          ))}
        </ol>
      </section>
    </div>
  );
}
