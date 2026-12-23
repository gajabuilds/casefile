/** The customer's uploads in words: where each one stands while it is sent, then checked. */

import type { CaseDocument } from "@/api/checker";
import { formatDate } from "@/lib/formatPipeline";
import { plural } from "@/lib/formatResearch";
import { formatNameInSentence } from "@/lib/formatRules";

/** Where one document's upload stands on this page: being sent, refused with why, or neither. */
export type UploadState = {
  isUploading: boolean;
  failure: string | null;
};

/** A document nothing is being sent for. */
export const NOT_UPLOADING: UploadState = { isUploading: false, failure: null };

/** The files the picker offers. The engine checks each file's content itself. */
export const ACCEPTED_FILES = ".pdf,.jpg,.jpeg,.png";

/** What the customer reads about the files they can send: the engine's limits, in short. */
export const UPLOAD_LIMITS = "A PDF up to 10 MB, or a JPG or PNG up to 7 MB.";

/** One line on an upload: "PDF · 2 pages · 23 Dec 2026" in British English, or "Photo · …". */
export function uploadDetail(document: CaseDocument, locale?: string, timeZone?: string): string {
  const isPdf = document.contentType === "application/pdf";
  const kind = isPdf ? `PDF · ${plural(document.pageCount, "page")}` : "Photo";

  return `${kind} · ${formatDate(document.uploadedAt, locale, timeZone)}`;
}

/**
 * What the customer reads when the check found a problem with their file: what it is, then what
 * to do. Null when there is nothing for them to fix.
 */
export function uploadProblem(document: CaseDocument): string | null {
  switch (document.status) {
    case "checking":
    case "confirmed":
      return null;
    case "wrong_document":
      return wrongDocumentMessage(document);
    case "unreadable":
      return "We can't read this file. Upload a clearer photo or scan.";
    case "incomplete":
      return "Part of this document is missing. Upload all of it, with every page and edge showing.";
    case "check_failed":
      return "We couldn't check this file. Upload it again, or try another photo or scan.";
  }
}

/** "This looks like your bank statement, not your iqama. Upload your iqama." */
function wrongDocumentMessage(document: CaseDocument): string {
  const wanted = formatNameInSentence(document.type);

  if (document.looksLike === null) {
    return `This doesn't look like your ${wanted}. Upload your ${wanted}.`;
  }

  const found = formatNameInSentence(document.looksLike);
  return `This looks like your ${found}, not your ${wanted}. Upload your ${wanted}.`;
}
