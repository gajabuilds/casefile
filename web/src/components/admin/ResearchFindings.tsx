import type { Research } from "@/api/builder";
import { FixedNotes } from "@/components/admin/FixedNotes";
import { ResearchAreaItem } from "@/components/admin/ResearchAreaItem";
import { ReviewNotes } from "@/components/admin/ReviewNotes";
import { plural } from "@/lib/formatResearch";

type ResearchFindingsProps = {
  research: Research;
  /** Whether step 5 has listed each area's requirements, so they're shown and counted. */
  showsRequirements: boolean;
};

/**
 * What research found, for the admin to read: a card for each area, with its pages and, once
 * step 5 has read them, what they require. The mistakes Casefile fixed in its own reading come
 * first, folded, then questions about the whole request, such as something asked for that no area
 * covers. How research read the request is in the request's own fold, at the top of the page.
 */
export function ResearchFindings({ research, showsRequirements }: ResearchFindingsProps) {
  const { areas } = research;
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

  return (
    <section aria-labelledby="research-findings" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="research-findings" className="text-title">
          What research found
        </h2>
        <p className="text-small text-muted">{counts}</p>
      </div>

      {showsRequirements && <FixedNotes notes={research.notes ?? []} />}
      {showsRequirements && (
        <ReviewNotes label="Notes for the whole request" notes={research.notes ?? []} />
      )}

      <ol aria-label="KYC areas" className="flex flex-col gap-4">
        {areas.map((area) => (
          <ResearchAreaItem key={area.area} area={area} showsRequirements={showsRequirements} />
        ))}
      </ol>
    </section>
  );
}
