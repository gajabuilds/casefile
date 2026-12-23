import { ChevronDown } from "lucide-react";

import type { UncheckedRequirement } from "@/api/builder";
import { ShortText } from "@/components/admin/ShortText";
import { formatAreaName, plural } from "@/lib/formatResearch";

type UncheckedListProps = {
  unchecked: UncheckedRequirement[];
};

/**
 * The requirements no rule checks, folded to one line, each with why, such as sanctions
 * screening, which no document check can test. Nothing is said when every requirement has a rule.
 */
export function UncheckedList({ unchecked }: UncheckedListProps) {
  const isEmpty = unchecked.length === 0;

  if (isEmpty) {
    return null;
  }

  return (
    <details className="group rounded-lg border border-border bg-surface shadow-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:px-6">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-heading">
            {plural(unchecked.length, "requirement")} to check by hand
          </span>
          <span className="text-small text-muted">
            No document can prove these, so a person checks them.
          </span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden
          className="shrink-0 text-faint transition group-open:rotate-180"
        />
      </summary>

      <ol
        aria-label="Requirements no rule checks"
        className="flex flex-col border-t border-border px-4 pb-4 sm:px-6"
      >
        {unchecked.map((item, index) => (
          <li
            // Two areas can list the same words, so the place keeps keys apart.
            key={`${String(index)} ${item.area}`}
            className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 last:pb-0"
          >
            <ShortText text={item.requirement.description} className="text-body text-foreground" />
            <p className="text-small text-muted">
              {formatAreaName(item.area)} · {item.reason}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}
