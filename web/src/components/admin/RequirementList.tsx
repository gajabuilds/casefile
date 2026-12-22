import type { Requirement } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { formatHost } from "@/lib/formatResearch";

type RequirementListProps = {
  /** The area's name, as the admin reads it. */
  areaName: string;
  requirements: Requirement[];
};

/**
 * What an area's saved pages require: each in plain words, with the page's own words under it
 * and a link to that page. The engine kept a requirement only when those words are on the saved
 * copy. An area whose pages gave no requirement says so, so the admin sees the gap.
 */
export function RequirementList({ areaName, requirements }: RequirementListProps) {
  const isEmpty = requirements.length === 0;

  if (isEmpty) {
    return (
      <Callout tone="review" title="No requirement found">
        <p>Casefile read this area&apos;s pages and found no requirement it could quote for it.</p>
      </Callout>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-overline text-faint">What the pages require</h4>
      <ol aria-label={`Requirements for ${areaName}`} className="flex flex-col gap-2">
        {requirements.map((requirement, index) => (
          // A page can state the same words for two requirements, so the place keeps keys apart.
          <li
            key={`${String(index)} ${requirement.url}`}
            className="flex flex-col gap-2 rounded-md border border-border p-3"
          >
            <p className="text-control">{requirement.description}</p>
            <blockquote
              cite={requirement.url}
              className="border-l-2 border-primary pl-3 text-small text-muted"
            >
              {requirement.quote}
            </blockquote>
            <a
              href={requirement.url}
              target="_blank"
              rel="noreferrer"
              className="w-fit font-mono text-caption break-all text-faint hover:underline"
            >
              {formatHost(requirement.url)}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
