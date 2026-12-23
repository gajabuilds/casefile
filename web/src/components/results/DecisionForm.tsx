import { BadgeCheck, CircleX } from "lucide-react";
import { useState } from "react";

import type { DecideCaseRequest } from "@/api/checker";
import { Callout } from "@/components/Callout";
import { ReasonForm } from "@/components/results/ReasonForm";
import { Button } from "@/components/ui/button";
import type { DecisionSender } from "@/lib/caseDecision";

type Outcome = DecideCaseRequest["outcome"];

type DecisionFormProps = {
  decision: DecisionSender;
};

/** The admin's two answers to a case. Either one asks for a reason before it is sent, for good. */
export function DecisionForm({ decision }: DecisionFormProps) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { failure } = decision;

  return (
    <section
      aria-labelledby="decision"
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="decision" className="text-title">
          Your decision
        </h2>
        <p className="text-control text-muted">It&apos;s final. The customer sees the outcome.</p>
      </div>

      {outcome === null ? (
        <AnswerButtons onAnswer={setOutcome} />
      ) : (
        <ReasonForm
          outcome={outcome}
          decision={decision}
          onCancel={() => {
            setOutcome(null);
          }}
        />
      )}

      {failure !== null && (
        <Callout tone="fail" title={failure.title}>
          <p>{failure.action}</p>
        </Callout>
      )}
    </section>
  );
}

function AnswerButtons({ onAnswer }: { onAnswer: (outcome: Outcome) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        onClick={() => {
          onAnswer("approved");
        }}
      >
        <BadgeCheck />
        Approve
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          onAnswer("rejected");
        }}
      >
        <CircleX />
        Reject
      </Button>
    </div>
  );
}
