import { useId } from "react";

import { RuleEditItem } from "@/components/admin/RuleEditItem";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDocumentName } from "@/lib/formatRules";
import type { DocumentEdit, RuleEdit } from "@/lib/ruleReview";

type DocumentRulesEditorProps = {
  document: DocumentEdit;
  rules: RuleEdit[];
  onChangeCustomers: (customers: string) => void;
  onChangeValue: (ruleId: string, value: string) => void;
  onRemoveRule: (ruleId: string) => void;
};

/** One document while the admin edits: which customers upload it, and the rules on it. */
export function DocumentRulesEditor(props: DocumentRulesEditorProps) {
  const { document, rules, onChangeCustomers, onChangeValue, onRemoveRule } = props;
  const customersId = useId();
  const name = formatDocumentName(document.name);
  const hasRules = rules.length > 0;

  return (
    <li className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-control font-semibold">{name}</h3>

      <div className="flex flex-col gap-2">
        <Label htmlFor={customersId}>
          Who uploads it <span className="sr-only">: {name}</span>
        </Label>
        <Input
          id={customersId}
          placeholder="Every customer"
          value={document.customers}
          onChange={(event) => {
            onChangeCustomers(event.target.value);
          }}
        />
      </div>

      {hasRules ? (
        <ul aria-label={`Rules on ${name}`} className="flex flex-col gap-2">
          {rules.map((edit) => (
            <RuleEditItem
              key={edit.rule.ruleId}
              edit={edit}
              onChangeValue={(value) => {
                onChangeValue(edit.rule.ruleId, value);
              }}
              onRemove={() => {
                onRemoveRule(edit.rule.ruleId);
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">Another document&apos;s rule compares with it.</p>
      )}
    </li>
  );
}
