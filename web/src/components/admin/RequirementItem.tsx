import { CircleAlert } from "lucide-react";

import type { Requirement, ReviewNote } from "@/api/builder";
import { NoteDetail } from "@/components/admin/NoteDetail";
import { ShortText } from "@/components/admin/ShortText";
import { Badge } from "@/components/ui/badge";
import { formatHost } from "@/lib/formatResearch";
import { NOTE_LABELS } from "@/lib/reviewNotes";

type RequirementItemProps = {
  requirement: Requirement;
  /** Step 5's notes about this requirement; empty when it is fine. */
  notes: ReviewNote[];
};

/**
 * One requirement on its own row: what it asks in plain words, a label and a line for each note
 * about it, and the saved page's own words one click away. The engine kept the requirement only
 * because those words are on the saved copy.
 */
export function RequirementItem({ requirement, notes }: RequirementItemProps) {
  const hasNotes = notes.length > 0;
  const host = formatHost(requirement.url);

  return (
    <li className="flex flex-col gap-2 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <ShortText text={requirement.description} className="text-body text-foreground" />
        </div>
        {hasNotes && (
          <div className="flex flex-wrap gap-1">
            {notes.map((note) => (
              <Badge
                key={note.note}
                variant="outline"
                className="border-review/20 bg-review-soft text-review"
              >
                <CircleAlert aria-hidden />
                {NOTE_LABELS[note.kind]}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {hasNotes && (
        <ul aria-label="Notes to settle" className="flex flex-col gap-1">
          {notes.map((note) => (
            <li key={note.note} className="flex flex-col gap-1 text-small text-muted">
              <p>{note.note}</p>
              <NoteDetail detail={note.detail} />
            </li>
          ))}
        </ul>
      )}

      <details>
        <summary className="w-fit cursor-pointer text-small text-primary hover:underline">
          Show the quote from {host}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          <blockquote
            cite={requirement.url}
            className="border-l-2 border-primary pl-3 text-small text-foreground"
          >
            {requirement.quote}
          </blockquote>
          <a
            href={requirement.url}
            target="_blank"
            rel="noreferrer"
            className="w-fit text-small text-primary hover:underline"
          >
            Open the page
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </details>
    </li>
  );
}
