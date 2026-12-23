import type { RuleSet } from "@/api/builder";
import { Callout } from "@/components/admin/Callout";
import { RuleItem } from "@/components/admin/RuleItem";
import { UncheckedList } from "@/components/admin/UncheckedList";
import { plural } from "@/lib/formatResearch";
import { formatDocumentName, rulesByDocument } from "@/lib/formatRules";

type RuleListProps = {
  ruleSet: RuleSet;
};

/**
 * What Casefile checks on its own: the rules step 6 drafted, grouped by the document they read,
 * one line each. The requirements no rule checks come last, folded, each with why.
 */
export function RuleList({ ruleSet }: RuleListProps) {
  const { rules, unchecked } = ruleSet;
  const groups = rulesByDocument(rules);
  const hasRules = rules.length > 0;

  return (
    <section aria-labelledby="drafted-rules" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="drafted-rules" className="text-title">
          What Casefile checks
        </h2>
        <p className="text-small text-muted">{plural(rules.length, "rule")}</p>
      </div>

      {!hasRules && (
        <Callout tone="review" title="No rule drafted">
          <p>No requirement fits a check Casefile can run. Each one says why below.</p>
        </Callout>
      )}

      <ol aria-label="Rules by document" className="flex flex-col gap-4">
        {groups.map((group) => {
          const name = formatDocumentName(group.document);

          return (
            <li
              key={group.document}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
            >
              <h3 className="text-heading">{name}</h3>
              <ol aria-label={`Rules on ${name}`} className="flex flex-col">
                {group.rules.map((rule) => (
                  <RuleItem key={rule.ruleId} rule={rule} />
                ))}
              </ol>
            </li>
          );
        })}
      </ol>

      <UncheckedList unchecked={unchecked} />
    </section>
  );
}
