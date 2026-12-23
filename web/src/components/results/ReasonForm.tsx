import { BadgeCheck, CircleX } from "lucide-react";
import { type SubmitEvent, useState } from "react";

import type { DecideCaseRequest } from "@/api/checker";
import { FormField } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { type DecisionSender, reasonProblem } from "@/lib/caseDecision";

type ReasonFormProps = {
  /** The answer the admin picked. */
  outcome: DecideCaseRequest["outcome"];
  decision: DecisionSender;
  onCancel: () => void;
};

const ANSWERS = {
  approved: { label: "Why do you approve?", confirm: "Yes, approve", icon: BadgeCheck },
  rejected: { label: "Why do you reject?", confirm: "Yes, reject", icon: CircleX },
};

/** The reason for the answer the admin picked, and the button that sends both. */
export function ReasonForm({ outcome, decision, onCancel }: ReasonFormProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const { label, confirm, icon: Icon } = ANSWERS[outcome];
  const { isSending } = decision;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = reasonProblem(reason);
    setError(problem);

    if (problem === undefined) {
      decision.send({ outcome, reason: reason.trim() });
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <FormField
        id="reason"
        label={label}
        hint="One sentence for your records. The customer never sees it."
        error={error}
      >
        {(control) => (
          <Textarea
            {...control}
            value={reason}
            disabled={isSending}
            onChange={(event) => {
              setReason(event.target.value);
            }}
          />
        )}
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSending}>
          <Icon />
          {isSending ? "Saving…" : confirm}
        </Button>
        <Button type="button" variant="outline" disabled={isSending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
