/** Plain words for a pipeline: where it stands, and when it was created or approved. */

// The engine's status values, as the admin reads them.
const STATUS_LABELS: Record<string, string> = {
  researching: "Researching",
  sources_ready: "Sources ready",
  saving_pages: "Saving pages",
  extracting: "Finding requirements",
  requirements_ready: "Requirements ready",
  drafting: "Drafting rules",
  draft: "Rules drafted",
  approved: "Approved",
  failed: "Failed",
};

// Each underscore in a snake_case value, such as "sources_ready".
const UNDERSCORES = /_/g;

/** A pipeline's status as the admin reads it: "sources_ready" becomes "Sources ready". */
export function formatPipelineStatus(status: string): string {
  const label = STATUS_LABELS[status];

  if (label !== undefined) {
    return label;
  }

  // A status this file doesn't know yet still reads as words.
  const words = status.replace(UNDERSCORES, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The day of a date and time, "23 Dec 2026" in British English, in the user's locale and zone. */
export function formatDate(date: string, locale?: string, timeZone?: string): string {
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone });

  return format.format(new Date(date));
}

/**
 * When a pipeline was created, short and readable: "22 Dec 2026, 09:30" in British English.
 * The user's own locale and time zone, unless they are given, as tests do.
 */
export function formatCreatedAt(createdAt: string, locale?: string, timeZone?: string): string {
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });

  return format.format(new Date(createdAt));
}
