import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";

import type { CaseDocument } from "@/api/checker";
import { uploadDetail } from "@/lib/uploads";

type UploadedFileProps = {
  document: CaseDocument;
  /** Whether the rules found something to fix on it, even though it is the right document. */
  needsFixing: boolean;
};

/** The file sent for one document: its name, and an icon for what the checks say about it. */
export function UploadedFile({ document, needsFixing }: UploadedFileProps) {
  const isChecking = document.status === "checking";
  const isGood = document.status === "confirmed" && !needsFixing;
  const detail = isChecking ? "Checking…" : uploadDetail(document);

  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="flex h-5 shrink-0 items-center">
        <CheckIcon isChecking={isChecking} isGood={isGood} />
      </span>
      <div className="min-w-0">
        <p className="text-control font-medium break-all">{document.fileName}</p>
        <p className="text-small text-muted">{detail}</p>
      </div>
    </div>
  );
}

function CheckIcon({ isChecking, isGood }: { isChecking: boolean; isGood: boolean }) {
  if (isChecking) {
    return <LoaderCircle aria-hidden className="animate-spin text-muted" />;
  }

  if (isGood) {
    return <CircleCheck aria-label="Confirmed" className="text-pass" />;
  }

  return <CircleAlert aria-label="Needs another file" className="text-fix" />;
}
