import { Check } from "lucide-react";
import { useState } from "react";

import type { RuleSet } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { DocumentRulesEditor } from "@/components/admin/DocumentRulesEditor";
import { Button } from "@/components/ui/button";
import { ruleReviewErrorMessage } from "@/lib/draftErrorMessages";
import {
  documentGroups,
  type RuleReview,
  startEdits,
  toRulesRequest,
  valueProblem,
  withCustomers,
  withoutRule,
  withValue,
} from "@/lib/ruleReview";

type RuleEditorProps = {
  ruleSet: RuleSet;
  review: RuleReview;
};

/**
 * The drafted rules, open for the admin to change: who uploads each document, and the rules on it.
 * Nothing is sent until they save, and Cancel leaves the rules as they were.
 */
export function RuleEditor({ ruleSet, review }: RuleEditorProps) {
  const [edits, setEdits] = useState(() => startEdits(ruleSet));
  const hasRules = edits.rules.length > 0;
  const hasProblem = edits.rules.some((edit) => valueProblem(edit) !== null);
  const canSave = hasRules && !hasProblem && !review.isSaving;
  const failure = review.saveFailure;
  const failureMessage = failure === null ? null : ruleReviewErrorMessage(failure.code);

  function handleSave() {
    review.save(toRulesRequest(edits));
  }

  return (
    <section
      aria-labelledby="edit-rules"
      className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6 shadow-card sm:px-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="edit-rules" className="text-heading">
          Edit rules
        </h2>
        <p className="text-caption text-faint">
          Nothing changes until you save. After that, a removed rule can&apos;t be brought back.
        </p>
      </div>

      <ol aria-label="Documents" className="flex flex-col gap-6">
        {documentGroups(edits).map(({ document, rules }) => (
          <DocumentRulesEditor
            key={document.name}
            document={document}
            rules={rules}
            onChangeCustomers={(customers) => {
              setEdits((current) => withCustomers(current, document.name, customers));
            }}
            onChangeValue={(ruleId, value) => {
              setEdits((current) => withValue(current, ruleId, value));
            }}
            onRemoveRule={(ruleId) => {
              setEdits((current) => withoutRule(current, ruleId));
            }}
          />
        ))}
      </ol>

      {!hasRules && (
        <Callout tone="review" title="Keep at least one rule">
          <p>Every rule is removed. Cancel to start again from the saved rules.</p>
        </Callout>
      )}

      {failureMessage !== null && (
        <Callout tone="fail" title={failureMessage.title}>
          <p>{failure?.reason ?? failureMessage.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap gap-3">
        <Button onClick={handleSave} disabled={!canSave}>
          <Check />
          {review.isSaving ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="outline" onClick={review.cancelEditing}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
