import type { Research } from "@/api/builder";
import { ResearchAreaItem } from "@/components/admin/ResearchAreaItem";

type ResearchFindingsProps = {
  research: Research;
  /** Whether step 5 has listed each area's requirements, so they're shown and counted. */
  showsRequirements: boolean;
};

/**
 * What research found, for the admin to read: the request in a sentence, its areas and pages,
 * and once step 5 has read the pages, what each area's pages require.
 */
export function ResearchFindings({ research, showsRequirements }: ResearchFindingsProps) {
  const { intent, areas } = research;
  const pageCount = areas.reduce((count, area) => count + area.sources.length, 0);
  const requirementCount = areas.reduce(
    (count, area) => count + (area.requirements ?? []).length,
    0,
  );
  const emptyAreaCount = areas.filter((area) => area.sources.length === 0).length;
  const pageCounts = `${plural(areas.length, "KYC area")} · ${plural(pageCount, "official page")}`;
  const emptyAreaNote = emptyAreaCount > 0 ? ` · ${emptyAreaCount} with no page` : "";
  const requirementNote = showsRequirements ? ` · ${plural(requirementCount, "requirement")}` : "";
  const counts = `${pageCounts}${emptyAreaNote}${requirementNote}`;
  const hasDocuments = intent.documents.length > 0;

  return (
    <section
      aria-labelledby="research-findings"
      className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6 shadow-card sm:px-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="research-findings" className="text-heading">
          What research found
        </h2>
        <p className="text-caption text-faint">{counts}</p>
      </div>

      <dl className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-faint">What you asked for</dt>
          <dd className="text-body">{intent.summary}</dd>
        </div>

        {hasDocuments && (
          <div className="flex flex-col gap-1">
            <dt className="text-caption text-faint">Documents you named</dt>
            <dd className="text-control">{intent.documents.join(", ")}</dd>
          </div>
        )}
      </dl>

      <ol aria-label="KYC areas" className="flex flex-col gap-4">
        {areas.map((area) => (
          <ResearchAreaItem key={area.area} area={area} showsRequirements={showsRequirements} />
        ))}
      </ol>
    </section>
  );
}

function plural(count: number, noun: string): string {
  const word = count === 1 ? noun : `${noun}s`;
  return `${count} ${word}`;
}
