import { plural } from "@/lib/formatResearch";

type DocumentProblemsProps = {
  /** What the checks found wrong with the document, each in one sentence. At least one. */
  problems: string[];
};

/** What to fix on one document: the first problem and what to do, the others folded away. */
export function DocumentProblems({ problems }: DocumentProblemsProps) {
  const [first, ...others] = problems;
  const hasOthers = others.length > 0;

  return (
    <div className="flex flex-col gap-1 text-small text-fix">
      <p>{first} Upload a new one.</p>

      {hasOthers && (
        <details>
          <summary className="w-fit cursor-pointer hover:underline">
            {plural(others.length, "more problem")}
          </summary>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
            {others.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
