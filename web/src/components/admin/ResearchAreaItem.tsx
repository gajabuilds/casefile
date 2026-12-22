import type { ResearchArea } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { RequirementList } from "@/components/admin/RequirementList";
import { ReviewNotes } from "@/components/admin/ReviewNotes";
import { ShortText } from "@/components/admin/ShortText";
import { SourceList } from "@/components/admin/SourceList";
import { formatAreaName, plural } from "@/lib/formatResearch";
import { countNotesToSettle } from "@/lib/reviewNotes";

type ResearchAreaItemProps = {
  area: ResearchArea;
  /** Whether step 5 has listed the area's requirements, so they're shown under its pages. */
  showsRequirements: boolean;
};

/**
 * One KYC area research picked, as a card: why the request needs it and its official pages.
 * An area research found no page for says so, so the admin sees the gap, not an empty list.
 * Once step 5 has read the pages, the card counts what they require and the notes to settle,
 * shows any note about the area as a whole, then lists each requirement with its own notes.
 */
export function ResearchAreaItem({ area, showsRequirements }: ResearchAreaItemProps) {
  const name = formatAreaName(area.area);
  const hasPages = area.sources.length > 0;
  const requirements = area.requirements ?? [];
  const notes = area.notes ?? [];

  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-heading">{name}</h3>
          {showsRequirements && (
            <p className="text-small text-muted">{countsFor(requirements.length, notes)}</p>
          )}
        </div>
        <ShortText text={area.reason} className="text-control text-muted" />
      </div>

      {!hasPages && (
        <Callout tone="review" title="No official page found">
          <p>Add one in Edit sources, or remove the area.</p>
        </Callout>
      )}

      <SourceList areaName={name} sources={area.sources} showsEvidence={!showsRequirements} />

      {showsRequirements && <ReviewNotes label={`Notes for ${name}`} notes={notes} />}
      {showsRequirements && (
        <RequirementList areaName={name} requirements={requirements} notes={notes} />
      )}
    </li>
  );
}

/** "3 requirements · 2 to settle", or only the requirements when nothing is left to settle. */
function countsFor(requirementCount: number, notes: ResearchArea["notes"]): string {
  const requirements = plural(requirementCount, "requirement");
  const toSettle = countNotesToSettle(notes ?? []);

  if (toSettle === 0) {
    return requirements;
  }

  return `${requirements} · ${String(toSettle)} to settle`;
}
