import type { SetupPipelineRequest } from "@/api/builder";

type RequestSummaryProps = {
  request: Omit<SetupPipelineRequest, "sources">;
  /** The pages the admin gave; null when they aren't known, as the engine doesn't keep them. */
  sources: string[] | null;
};

type SourcesProps = {
  sources: string[];
};

/** The request being set up, as it was sent, so the admin sees what the engine is working on. */
export function RequestSummary({ request, sources }: RequestSummaryProps) {
  const rows = [
    { label: "Country", value: request.country },
    { label: "Customer", value: request.customer },
    { label: "Product", value: request.product },
    { label: "What to check", value: request.instruction },
  ];

  return (
    <section
      aria-labelledby="request-summary"
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-card"
    >
      <h2 id="request-summary" className="text-heading">
        Your request
      </h2>

      <dl className="flex flex-col gap-4">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-1">
            <dt className="text-caption text-faint">{row.label}</dt>
            <dd className="text-control break-words whitespace-pre-line">{row.value}</dd>
          </div>
        ))}

        {sources !== null && <Sources sources={sources} />}
      </dl>
    </section>
  );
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
