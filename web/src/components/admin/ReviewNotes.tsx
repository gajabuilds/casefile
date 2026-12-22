import type { ReviewNote } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { NoteDetail } from "@/components/admin/NoteDetail";
import { NOTE_TITLES, standaloneNotes } from "@/lib/reviewNotes";

type ReviewNotesProps = {
  /** What the notes are about, for screen readers, such as "Notes for Identity". */
  label: string;
  notes: ReviewNote[];
};

/**
 * Step 5's questions that are about no one requirement, for the admin to settle before checks
 * are drafted, such as something asked for that no area covers: a short line, and the why under
 * Details. A question about a requirement shows on its row instead, a gap shows as the area's
 * empty requirement list, and the mistakes Casefile fixed itself are listed apart, folded.
 */
export function ReviewNotes({ label, notes }: ReviewNotesProps) {
  const notesToSettle = standaloneNotes(notes);
  const hasNotes = notesToSettle.length > 0;

  if (!hasNotes) {
    return null;
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {notesToSettle.map((note) => (
        <li key={note.note}>
          <Callout tone="review" title={NOTE_TITLES[note.kind]}>
            <p>{note.note}</p>
            <NoteDetail detail={note.detail} />
          </Callout>
        </li>
      ))}
    </ul>
  );
}
