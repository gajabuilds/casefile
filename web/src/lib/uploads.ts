/** The customer's uploads in words, and where each one stands while it is sent. */

import type { CaseDocument } from "@/api/checker";
import { formatDate } from "@/lib/formatPipeline";
import { plural } from "@/lib/formatResearch";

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
export const UPLOAD_LIMITS = "PDF, JPG or PNG, up to 10 MB each.";

/** One line on an upload: "PDF · 2 pages · 23 Dec 2026" in British English, or "Photo · …". */
export function uploadDetail(document: CaseDocument, locale?: string, timeZone?: string): string {
  const isPdf = document.contentType === "application/pdf";
  const kind = isPdf ? `PDF · ${plural(document.pageCount, "page")}` : "Photo";

  return `${kind} · ${formatDate(document.uploadedAt, locale, timeZone)}`;
}
