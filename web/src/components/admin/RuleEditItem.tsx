import { X } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type RuleEdit, valueLabel, valueProblem } from "@/lib/ruleReview";

type RuleEditItemProps = {
  edit: RuleEdit;
  onChangeValue: (value: string) => void;
  onRemove: () => void;
};

/** One rule while the admin edits: its number, for a check that takes one, and a way to drop it. */
export function RuleEditItem({ edit, onChangeValue, onRemove }: RuleEditItemProps) {
  const valueId = useId();
  const problemId = `${valueId}-problem`;
  const { description } = edit.rule;
  const label = valueLabel(edit.rule);
  const problem = valueProblem(edit);
  const hasProblem = problem !== null;

  return (
    <li className="flex items-start justify-between gap-3 rounded-md border border-border bg-subtle p-3">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="py-1.5 text-control font-medium break-words">{description}</span>

        {label !== null && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={valueId}>
              {label} <span className="sr-only">: {description}</span>
            </Label>
            <Input
              id={valueId}
              inputMode="decimal"
              className="w-20"
              value={edit.value}
              aria-invalid={hasProblem}
              aria-describedby={hasProblem ? problemId : undefined}
              onChange={(event) => {
                onChangeValue(event.target.value);
              }}
            />
          </div>
        )}

        {hasProblem && (
          <p id={problemId} className="text-small text-fail">
            {problem}
          </p>
        )}
      </div>

      <Button variant="ghost" size="icon-sm" onClick={onRemove}>
        <X />
        <span className="sr-only">Remove rule: {description}</span>
      </Button>
    </li>
  );
}
