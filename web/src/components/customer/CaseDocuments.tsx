import type { FetchCaseResponse } from "@/api/checker";
import { CaseNextStep } from "@/components/customer/CaseNextStep";
import { DocumentFacts } from "@/components/customer/DocumentFacts";
import { DocumentUpload } from "@/components/customer/DocumentUpload";
import { UploadedFile } from "@/components/customer/UploadedFile";
import { DocumentToUpload } from "@/components/DocumentToUpload";
import { caseStage, countConfirmed, problemsOf, type Submission } from "@/lib/caseProgress";
import type { GuideDocument } from "@/lib/customerGuide";
import { NOT_UPLOADING, type UploadState } from "@/lib/uploads";

type CaseDocumentsProps = {
  /** The documents this customer needs. */
  documents: GuideDocument[];
  /** Their case, with the newest file they sent for each document. */
  customerCase: FetchCaseResponse;
  /** Where each document's upload stands, by its type. */
  states: Record<string, UploadState>;
  onUpload: (type: string, file: File) => void;
  submission: Submission;
};

/** The documents a customer needs, each with its upload, and what to do next above them. */
export function CaseDocuments(props: CaseDocumentsProps) {
  const { documents, customerCase, states, onUpload, submission } = props;
  const stage = caseStage(customerCase, documents);
  const isUploading = Object.values(states).some((state) => state.isUploading);

  return (
    <div className="flex flex-col gap-6">
      <div aria-live="polite">
        <CaseNextStep
          stage={stage}
          errorCode={customerCase.errorCode}
          isUploading={isUploading}
          submission={submission}
        />
      </div>

      <section
        aria-labelledby="your-documents"
        className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="your-documents" className="text-title">
            Your documents
          </h2>
          <p aria-live="polite" className="text-small text-muted">
            {countConfirmed(customerCase)} of {documents.length} confirmed
          </p>
        </div>

        <ol aria-labelledby="your-documents" className="flex flex-col">
          {documents.map((document) => (
            <DocumentToUpload key={document.type} document={document}>
              <DocumentRow
                document={document}
                customerCase={customerCase}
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

type DocumentRowProps = {
  document: GuideDocument;
  customerCase: FetchCaseResponse;
  state: UploadState;
  onUpload: (file: File) => void;
};

/** One document's file, with its upload while another file is accepted, and what was read. */
function DocumentRow({ document, customerCase, state, onUpload }: DocumentRowProps) {
  const uploaded = customerCase.documents.find((file) => file.type === document.type) ?? null;
  const canUpload = uploaded === null || uploaded.canReplace;

  return (
    <div className="mt-2 flex flex-col gap-2">
      {canUpload ? (
        <DocumentUpload
          name={document.name}
          uploaded={uploaded}
          problems={problemsOf(customerCase, document.type)}
          state={state}
          onUpload={onUpload}
        />
      ) : (
        <UploadedFile document={uploaded} needsFixing={false} />
      )}

      {uploaded !== null && <DocumentFacts name={document.name} facts={uploaded.facts} />}
    </div>
  );
}
