import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";

import type { CaseDocument } from "@/api/checker";
import { uploadDetail } from "@/lib/uploads";

type UploadedFileProps = {
  document: CaseDocument;
};

/** The file sent for one document: its name, and an icon for what the check says about it. */
export function UploadedFile({ document }: UploadedFileProps) {
  const isChecking = document.status === "checking";
  const detail = isChecking ? "Checking…" : uploadDetail(document);

  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="flex h-5 shrink-0 items-center">
        <CheckIcon status={document.status} />
      </span>
      <div className="min-w-0">
        <p className="text-control font-medium break-all">{document.fileName}</p>
        <p className="text-small text-muted">{detail}</p>
      </div>
    </div>
  );
}

function CheckIcon({ status }: { status: CaseDocument["status"] }) {
  if (status === "checking") {
    return <LoaderCircle aria-hidden className="animate-spin text-muted" />;
  }

  if (status === "confirmed") {
    return <CircleCheck aria-label="Confirmed" className="text-pass" />;
  }

  return <CircleAlert aria-label="Needs another file" className="text-fix" />;
}
