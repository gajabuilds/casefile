import { ChevronDown } from "lucide-react";

import type { Research, SetupPipelineRequest } from "@/api/builder";

type RequestSummaryProps = {
  request: Omit<SetupPipelineRequest, "sources">;
  /** The pages the admin gave; null when they aren't known, as the engine doesn't keep them. */
  sources: string[] | null;
  /** How research read the request; null before research has run. */
  intent: Research["intent"] | null;
};

type SummaryRow = {
  label: string;
  value: string;
};

type SourcesProps = {
  sources: string[];
};

/**
 * The request being set up, folded to one line so it doesn't push the results down: the admin's
 * own words show in the line, and the whole request opens under it, with how research read it.
 */
export function RequestSummary({ request, sources, intent }: RequestSummaryProps) {
  const rows = summaryRows(request, intent);

  return (
    <section
      aria-labelledby="request-summary"
      className="rounded-lg border border-border bg-surface shadow-card"
    >
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-6">
          <h2 id="request-summary" className="shrink-0 text-control font-semibold">
            Your request
          </h2>
          <span className="min-w-0 flex-1 truncate text-small text-muted group-open:invisible">
            {request.instruction}
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 text-faint transition group-open:rotate-180"
          />
        </summary>

        <dl className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:px-6">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-1">
              <dt className="text-caption text-faint">{row.label}</dt>
              <dd className="text-control break-words whitespace-pre-line">{row.value}</dd>
            </div>
          ))}

          {sources !== null && <Sources sources={sources} />}
        </dl>
      </details>
    </section>
  );
}

/** The request's fields, then how research read it, and the documents it found named. */
function summaryRows(
  request: RequestSummaryProps["request"],
  intent: RequestSummaryProps["intent"],
): SummaryRow[] {
  const rows = [
    { label: "Country", value: request.country },
    { label: "Customer", value: request.customer },
    { label: "Product", value: request.product },
    { label: "What to check", value: request.instruction },
  ];

  if (intent === null) {
    return rows;
  }

  rows.push({ label: "How Casefile read it", value: intent.summary });

  const hasDocuments = intent.documents.length > 0;
  if (hasDocuments) {
    rows.push({ label: "Documents you named", value: intent.documents.join(", ") });
  }

  return rows;
}

function Sources({ sources }: SourcesProps) {
  const hasSources = sources.length > 0;

  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption text-faint">Sources</dt>
      {hasSources ? (
        sources.map((source) => (
          <dd key={source} className="font-mono text-caption font-normal break-all">
            {source}
          </dd>
        ))
      ) : (
        <dd className="text-control text-muted">None given: Casefile searches for them.</dd>
      )}
    </div>
  );
}
