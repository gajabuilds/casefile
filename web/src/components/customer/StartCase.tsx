import { ArrowRight } from "lucide-react";
import { type SyntheticEvent, useState } from "react";

import type { RuleSet } from "@/api/builder";
import { Callout } from "@/components/Callout";
import { GroupChoices } from "@/components/customer/GroupChoices";
import { Button } from "@/components/ui/button";
import { customerGroups, documentsFor } from "@/lib/customerGuide";
import type { ErrorMessage } from "@/lib/errorMessages";
import { plural } from "@/lib/formatResearch";

type StartCaseProps = {
  ruleSet: RuleSet;
  isStarting: boolean;
  /** Why the case didn't start, or null. */
  failure: ErrorMessage | null;
  onStart: (groups: string[]) => void;
};

/** Before a case starts: which customer this is, when it changes what they upload, and Start. */
export function StartCase({ ruleSet, isStarting, failure, onStart }: StartCaseProps) {
  const [chosen, setChosen] = useState<string[]>([]);
  const groups = customerGroups(ruleSet);
  const documentCount = documentsFor(ruleSet, chosen).length;
  const hasDocuments = documentCount > 0;

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    onStart(chosen);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
    >
      {groups.length > 0 && <GroupChoices groups={groups} chosen={chosen} onChange={setChosen} />}

      {failure !== null && (
        <Callout tone="fail" title={failure.title}>
          <p>{failure.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={isStarting || !hasDocuments}>
          {isStarting ? "Starting…" : "Start"}
          <ArrowRight />
        </Button>
        <p aria-live="polite" className="text-control text-muted">
          {hasDocuments
            ? `You'll need ${plural(documentCount, "document")}.`
            : "Tick at least one to start."}
        </p>
      </div>
    </form>
  );
}
