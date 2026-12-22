import type { Requirement, ReviewNote } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { RequirementItem } from "@/components/admin/RequirementItem";
import { notesAbout } from "@/lib/reviewNotes";

type RequirementListProps = {
  /** The area's name, as the admin reads it. */
  areaName: string;
  requirements: Requirement[];
  /** Step 5's notes for the area; each requirement shows the ones about it. */
  notes: ReviewNote[];
};

/**
 * What an area's saved pages require, one row each, with step 5's notes about each requirement
 * on its own row. An area whose pages gave no requirement says so, so the admin sees the gap:
 * this is how the web app shows step 5's gap note.
 */
export function RequirementList({ areaName, requirements, notes }: RequirementListProps) {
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
      <ol aria-label={`Requirements for ${areaName}`} className="flex flex-col">
        {requirements.map((requirement, index) => (
          <RequirementItem
            // A page can state the same words for two requirements, so the place keeps keys apart.
            key={`${String(index)} ${requirement.url}`}
            requirement={requirement}
            notes={notesAbout(requirement, notes)}
          />
        ))}
      </ol>
    </div>
  );
}
