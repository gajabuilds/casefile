import { Upload } from "lucide-react";
import { type ChangeEvent, useRef } from "react";

import type { CaseDocument } from "@/api/checker";
import { UploadedFile } from "@/components/customer/UploadedFile";
import { Button } from "@/components/ui/button";
import { ACCEPTED_FILES, uploadProblem, type UploadState } from "@/lib/uploads";

type DocumentUploadProps = {
  /** The document's name in words, such as "Iqama". */
  name: string;
  /** The file that counts now, or null before the first upload. */
  uploaded: CaseDocument | null;
  state: UploadState;
  onUpload: (file: File) => void;
};

/** The upload on one document's row: the file sent so far, Upload or Replace, and what to fix. */
export function DocumentUpload({ name, uploaded, state, onUpload }: DocumentUploadProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const action = uploaded === null ? "Upload" : "Replace";
  const buttonText = state.isUploading ? "Uploading…" : action;

  // What to fix in the file sent earlier matters only until another one is on its way or refused.
  const isNewFileSent = state.isUploading || state.failure !== null;
  const problem = isNewFileSent || uploaded === null ? null : uploadProblem(uploaded);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (file !== undefined) {
      onUpload(file);
    }

    // Cleared, so choosing the same file again, once it's fixed, still counts as a change.
    event.target.value = "";
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        {uploaded !== null && <UploadedFile document={uploaded} />}

        <input
          ref={fileInput}
          type="file"
          hidden
          aria-label={`File for ${name}`}
          accept={ACCEPTED_FILES}
          onChange={handleChange}
        />
        <Button
          variant="outline"
          size="sm"
          aria-label={`${buttonText} ${name}`}
          disabled={state.isUploading}
          onClick={() => fileInput.current?.click()}
        >
          <Upload />
          {buttonText}
        </Button>
      </div>

      {state.failure !== null && (
        <p role="alert" className="text-small text-fail">
          {state.failure}
        </p>
      )}

      {problem !== null && (
        <p role="alert" className="text-small text-fix">
          {problem}
        </p>
      )}
    </div>
  );
}
