import { ArrowUpRight, FileText } from "lucide-react";

import type { Source } from "@/api/builder";
import { PageStatus } from "@/components/admin/PageStatus";
import { ShortText } from "@/components/admin/ShortText";
import { Badge } from "@/components/ui/badge";
import { formatHost, formatPageTitle } from "@/lib/formatResearch";

type SourceListProps = {
  /** The area's name, as the admin reads it. */
  areaName: string;
  sources: Source[];
  /** Whether each page shows its quote and why research picked it, as the admin reviews them. */
  showsEvidence: boolean;
};

/**
 * An area's official pages, one short row each: a readable title linking to the page, its site,
 * and whether its copy was saved. While the admin reviews the sources, each page also shows the
 * words research quoted from it and why it picked it; once the requirements are listed, they
 * carry the evidence, so the rows stay short. A page the admin added says so.
 */
export function SourceList({ areaName, sources, showsEvidence }: SourceListProps) {
  return (
    <ul aria-label={`Official pages for ${areaName}`} className="flex flex-col gap-2">
      {sources.map((source) => {
        const hasQuote = showsEvidence && Boolean(source.quote);
        const { reason } = source;
        const hasReason = showsEvidence && typeof reason === "string";

        return (
          <li
            key={source.url}
            className="flex flex-col gap-2 rounded-md border border-border bg-subtle px-3 py-2"
          >
            <div className="flex items-start gap-2">
              <FileText size={16} aria-hidden className="mt-0.5 shrink-0 text-faint" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-fit items-start gap-1 text-control font-medium text-primary hover:underline"
                >
                  <span className="min-w-0 break-words">
                    {formatPageTitle(source.title, source.url)}
                  </span>
                  <ArrowUpRight size={16} aria-hidden className="mt-0.5 shrink-0" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-caption font-normal break-all text-faint">
                    {formatHost(source.url)}
                  </span>
                  {source.origin === "admin" && (
                    <Badge
                      variant="outline"
                      className="border-review/20 bg-review-soft text-review"
                    >
                      Added by you
                    </Badge>
                  )}
                  <PageStatus page={source} />
                </div>
              </div>
            </div>

            {hasQuote && (
              <blockquote
                cite={source.url}
                className="border-l-2 border-primary pl-3 text-small text-foreground"
              >
                {source.quote}
              </blockquote>
            )}
            {hasReason && <ShortText text={reason} className="text-small text-muted" />}
          </li>
        );
      })}
    </ul>
  );
}
