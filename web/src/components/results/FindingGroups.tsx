import type { FindingItem } from "@/api/checker";
import { FindingRow } from "@/components/results/FindingRow";
import { summarizeFindings } from "@/lib/formatCase";
import { plural } from "@/lib/formatResearch";

type FindingGroupsProps = {
  findings: FindingItem[];
};

/** What the checks found: first those that need a person to look, then the passed ones, folded. */
export function FindingGroups({ findings }: FindingGroupsProps) {
  const passed = findings.filter((finding) => finding.status === "pass");
  const others = findings.filter((finding) => finding.status !== "pass");

  return (
    <section
      aria-labelledby="findings"
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
    >
      <h2 id="findings" className="text-title">
        {summarizeFindings(findings)}
      </h2>

      {others.length > 0 && <FindingList label="Needs a look" findings={others} />}

      {passed.length > 0 && (
        <details>
          <summary className="w-fit cursor-pointer text-control text-primary hover:underline">
            {plural(passed.length, "passed check")}
          </summary>
          <div className="mt-4">
            <FindingList label="Passed" findings={passed} />
          </div>
        </details>
      )}
    </section>
  );
}

function FindingList({ label, findings }: { label: string; findings: FindingItem[] }) {
  return (
    <ul aria-label={label} className="flex flex-col">
      {findings.map((finding) => (
        <FindingRow key={finding.ruleId} finding={finding} />
      ))}
    </ul>
  );
}
