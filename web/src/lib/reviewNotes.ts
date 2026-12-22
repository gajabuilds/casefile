/**
 * Step 5's notes, as the admin reads them. A note is a question for the admin, or a record of a
 * mistake Casefile already fixed in its own reading, such as a requirement listed twice. Questions
 * show where they belong; fixes are listed together, folded.
 */

import type { Requirement, ReviewNote } from "@/api/builder";

type NoteKind = ReviewNote["kind"];

/** The title of a question that stands on its own, such as one about the whole request. */
export const NOTE_TITLES: Record<NoteKind, string> = {
  gap: "No requirement found",
  missing: "Something you asked for is missing",
  conflict: "The pages disagree",
  unclear: "Not clear enough to check",
  not_for_this_request: "Not for this request",
  not_a_customer_check: "Not a check on the customer",
  out_of_date: "Out of date",
  not_what_the_page_says: "Not what the page says",
  duplicate: "Asked for twice",
};

/** The short label a question gets on the row of a requirement it is about. */
export const NOTE_LABELS: Record<NoteKind, string> = {
  gap: "No requirement",
  missing: "Missing",
  conflict: "Pages disagree",
  unclear: "Not clear",
  not_for_this_request: "Not for this request",
  not_a_customer_check: "Not a customer check",
  out_of_date: "Out of date",
  not_what_the_page_says: "Quote doesn't match",
  duplicate: "Asked twice",
};

/** What Casefile did about each kind of mistake it fixes itself. */
const FIX_TITLES: Partial<Record<NoteKind, string>> = {
  duplicate: "Removed a repeat",
  not_a_customer_check: "Removed: not a check on the customer",
  not_for_this_request: "Removed: not for this request",
  not_what_the_page_says: "Reworded to match its quote",
};

/** The questions about one requirement, shown on its row. A conflict is on each it names. */
export function notesAbout(requirement: Requirement, notes: ReviewNote[]): ReviewNote[] {
  return questionsIn(notes).filter((note) =>
    note.requirements.some((named) => isSame(named, requirement)),
  );
}

/**
 * The questions about no particular requirement, such as something asked for that no area covers.
 * A gap is left out: the area's empty requirement list already says it.
 */
export function standaloneNotes(notes: ReviewNote[]): ReviewNote[] {
  return questionsIn(notes).filter((note) => {
    const isAboutNoRequirement = note.requirements.length === 0;
    const isGap = note.kind === "gap";
    return isAboutNoRequirement && !isGap;
  });
}

/** How many questions an area has for the admin to settle, gaps left out. */
export function countNotesToSettle(notes: ReviewNote[]): number {
  return questionsIn(notes).filter((note) => note.kind !== "gap").length;
}

/** The mistakes Casefile already fixed in its own reading. */
export function fixedNotes(notes: ReviewNote[]): ReviewNote[] {
  return notes.filter((note) => note.isFixed);
}

/** What Casefile did about a fixed note, such as "Removed a repeat". */
export function fixTitle(kind: NoteKind): string {
  return FIX_TITLES[kind] ?? NOTE_TITLES[kind];
}

/** The notes still waiting on the admin: every note Casefile didn't fix itself. */
function questionsIn(notes: ReviewNote[]): ReviewNote[] {
  return notes.filter((note) => !note.isFixed);
}

/** Two requirements are the same when they say the same thing, quoting the same page. */
function isSame(first: Requirement, second: Requirement): boolean {
  const hasSameWords = first.description === second.description && first.quote === second.quote;
  return hasSameWords && first.url === second.url;
}
