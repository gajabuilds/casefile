import { ChevronDown } from "lucide-react";

import type { Rule } from "@/api/builder";
import { ShortText } from "@/components/admin/ShortText";
import { Badge } from "@/components/ui/badge";
import { formatHost } from "@/lib/formatResearch";
import { formatCheck, formatSeverity } from "@/lib/formatRules";

type RuleItemProps = {
  rule: Rule;
};

/**
 * One drafted rule on its own line: what it checks, and the check it runs. A click on the line
 * opens the requirement it comes from, quoted from the saved page, and what a failure means.
 */
export function RuleItem({ rule }: RuleItemProps) {
  const { source } = rule;
  const host = formatHost(source.url);

  return (
    <li className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
            <span className="text-body text-foreground">{rule.description}</span>
            <Badge variant="outline">{formatCheck(rule)}</Badge>
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 text-faint transition group-open:rotate-180"
          />
        </summary>

        <div className="mt-2 flex flex-col gap-2">
          <ShortText text={source.requirement} className="text-small text-muted" />
          <blockquote
            cite={source.url}
            className="border-l-2 border-primary pl-3 text-small text-foreground"
          >
            {source.quote}
          </blockquote>
          <p className="text-small text-muted">{formatSeverity(rule.severity)}</p>
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="w-fit text-small text-primary hover:underline"
          >
            Open the page on {host}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </details>
    </li>
  );
}
