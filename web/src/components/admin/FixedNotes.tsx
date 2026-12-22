import { ChevronDown, CircleCheck } from "lucide-react";

import type { ReviewNote } from "@/api/builder";
import { plural } from "@/lib/formatResearch";
import { fixedNotes, fixTitle } from "@/lib/reviewNotes";

type FixedNotesProps = {
  notes: ReviewNote[];
};

/**
 * The mistakes Casefile fixed in its own reading, such as a requirement listed twice, folded to
 * one line. The admin can open it to see each fix, why, and the requirements as first read.
 */
export function FixedNotes({ notes }: FixedNotesProps) {
  const fixes = fixedNotes(notes);
  const hasFixes = fixes.length > 0;

  if (!hasFixes) {
    return null;
  }

  const summary = `Casefile fixed ${plural(fixes.length, "mistake")} in what it read`;

  return (
    <details className="group rounded-md border border-border bg-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <CircleCheck size={16} aria-hidden className="shrink-0 text-pass" />
        <span className="flex-1 text-control font-semibold">{summary}</span>
        <ChevronDown
          size={16}
          aria-hidden
          className="shrink-0 text-faint transition group-open:rotate-180"
        />
      </summary>

      <ul aria-label="What Casefile fixed" className="flex flex-col border-t border-border">
        {fixes.map((note) => (
          <FixedNote key={`${note.kind}: ${note.note}`} note={note} />
        ))}
      </ul>
    </details>
  );
}

type FixedNoteProps = {
  note: ReviewNote;
};

/** One fix: what Casefile did, in one line, then why and what it first read, folded. */
function FixedNote({ note }: FixedNoteProps) {
  const hasDetail = typeof note.detail === "string" && note.detail !== "";

  return (
    <li className="flex flex-col gap-1 border-t border-border px-4 py-3 first:border-t-0">
      <p className="text-small font-semibold text-foreground">{fixTitle(note.kind)}</p>
      <p className="text-small text-muted">{note.note}</p>
      <details>
        <summary className="w-fit cursor-pointer text-small text-primary hover:underline">
          Details
        </summary>
        <div className="mt-1 flex flex-col gap-1 text-small text-muted">
          {hasDetail && <p>{note.detail}</p>}
          <ul aria-label="As Casefile first read it" className="flex flex-col gap-1">
            {note.requirements.map((requirement) => (
              <li key={requirement.quote}>{requirement.description}</li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}
