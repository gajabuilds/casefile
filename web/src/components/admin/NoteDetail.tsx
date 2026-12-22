type NoteDetailProps = {
  /** Why the note says what it says; null on notes saved before the engine wrote one. */
  detail: string | null | undefined;
};

/** The why behind a note, folded under Details so the note itself stays one short line. */
export function NoteDetail({ detail }: NoteDetailProps) {
  const hasDetail = typeof detail === "string" && detail !== "";

  if (!hasDetail) {
    return null;
  }

  return (
    <details>
      <summary className="w-fit cursor-pointer text-small text-primary hover:underline">
        Details
      </summary>
      <p className="mt-1 text-small text-muted">{detail}</p>
    </details>
  );
}
