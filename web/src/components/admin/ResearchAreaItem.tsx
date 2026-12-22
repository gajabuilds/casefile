import { ArrowUpRight } from "lucide-react";

import type { ResearchArea } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { PageStatus } from "@/components/admin/PageStatus";
import { RequirementList } from "@/components/admin/RequirementList";
import { Badge } from "@/components/ui/badge";
import { formatAreaName, formatHost } from "@/lib/formatResearch";

type ResearchAreaItemProps = {
  area: ResearchArea;
  /** Whether step 5 has listed the area's requirements, so they're shown under its pages. */
  showsRequirements: boolean;
};

/**
 * One KYC area research picked: why the request needs it, and the official pages for it.
 * Each page shows its own words, which the engine checked, before the AI's reason for it.
 * A page saved before research quoted its pages has no quote, so it shows only the reason. A page
 * the admin added says so, with no quote or reason: nothing has read it yet. Once step 4 has
 * read a page, it says whether its copy was saved, and if not, why.
 * An area research found no page for says so, so the admin sees the gap, not an empty list.
 * Once step 5 has read the pages, the area lists what they require.
 */
export function ResearchAreaItem({ area, showsRequirements }: ResearchAreaItemProps) {
  const name = formatAreaName(area.area);
  const hasPages = area.sources.length > 0;

  return (
    <li className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <h3 className="text-control font-semibold">{name}</h3>
        <p className="text-small text-muted">{area.reason}</p>
      </div>

      {!hasPages && (
        <Callout tone="review" title="No official page found">
          <p>
            Research searched the official sites, then the whole web, and found no official page it
            could quote for this area. Add one with Edit sources, or remove the area.
          </p>
        </Callout>
      )}

      <ul aria-label={`Official pages for ${name}`} className="flex flex-col gap-2">
        {area.sources.map((source) => (
          <li
            key={source.url}
            className="flex flex-col gap-1 rounded-md border border-border bg-subtle p-3"
          >
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-1 text-control font-medium text-primary hover:underline"
            >
              <span className="min-w-0 break-words">{source.title}</span>
              <ArrowUpRight size={16} aria-hidden className="mt-0.5 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <span className="font-mono text-caption font-normal break-all text-faint">
              {formatHost(source.url)}
            </span>
            {source.quote ? (
              <blockquote
                cite={source.url}
                className="border-l-2 border-primary pl-3 text-small text-foreground"
              >
                {source.quote}
              </blockquote>
            ) : null}
            {source.reason !== null && <p className="text-small text-muted">{source.reason}</p>}
            {source.origin === "admin" && (
              <Badge variant="outline" className="border-review/20 bg-review-soft text-review">
                Added by you
              </Badge>
            )}
            <PageStatus page={source} />
          </li>
        ))}
      </ul>

      {showsRequirements && (
        <RequirementList areaName={name} requirements={area.requirements ?? []} />
      )}
    </li>
  );
}
